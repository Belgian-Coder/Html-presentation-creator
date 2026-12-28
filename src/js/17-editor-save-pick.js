//@ editor methods for saving continued: choosing where to save (pick, replace, save into, write, reload, Save as).
//@ inside: const editor = { ... } (from 17-editor-save)
//@ uses: outputScope, dropUnusedEffectCss, dataBlocks, deckLanguages, copyThemeOnly, keepActiveThemeOnly, packedTextsOf, editor, showToast, ui, CONFIG, currentFileName, deck, editorCanvas, scenes, textFingerprint, saveFileName, editorRoutes, editorTools, SESSION_KEYS, DECK_ID, editorStore, markInterface, editorShare, editorTalkView, editorNarration, fileLineage (from 01b-data-blocks, 17-editor-file-shrink, 17-editor-core-editor, 17-editor-core, 03c-interface, 02-state, 18-editor-canvas, 17-editor-routes, 19-tools-animations-2, 20e-editor-share, 04-texts, 01-config, 17-editor-storage, 17-editor-routes-view)
//@ where: editor-only
    /** The save window, then Save into the chosen file. Another name: a new, empty file gets the work as a separate
        presentation; one with something in it is replaced only when you say so. The same name is not enough (another
        folder, another copy): its content decides. This file: saved. An empty file: saved too (the browser empties a file as soon as it
        is picked); when it was one in another folder, the reloaded page says so and keeps the work (finishSaveAfterReload). A file with other content (changed outside, or another presentation): replaced only when you say so
        (askToReplace, in the editor: no browser question). */
    async pickAndSave(save) {
      const handle = await this.pickFile(saveFileName());   // (round 291: a fresh talk suggests its own name, never the example's file)
      if (!handle) return;
      if (handle === PICKER_FAILED) { this.downloadWork(true); return; }
      if (handle.name !== currentFileName()) {
        const file = await this.readHandle(handle);
        if (!file || file.size) { this.askToReplace(handle, ui(handle.name === saveFileName() ? 'editor.pickedOtherContent' : 'editor.otherFileName', { file: handle.name, current: currentFileName() })); return; }   // (its content would be lost, or cannot be read)
        await this.saveInto(handle, save);
        return;
      }
      const intoFile = async inSave => {
        const file = await this.readHandle(handle);
        if (!file) { this.askToReplace(handle, ui('editor.pickedOtherContent', { file: handle.name })); return; }   // (cannot be read: it may hold work)
        if (!file.size) { await this.saveInto(handle, inSave); return; }
        // replacing a file is explicit, also when it holds the same text (it can be another copy): only the file Save already writes into goes without asking
        const identical = await this.isThisPage(file);   // (the same text: nothing to lose, the system already asked to replace it)
        if (!identical) { this.askToReplace(handle, ui('editor.pickedOtherContent', { file: handle.name })); return; }
        await this.saveInto(handle, inSave);
      };
      await (save ? intoFile(save) : saveTransaction(intoFile, true));
    },
    /** The chosen file holds something else than this page (`question` says what): nothing is written until you choose Replace it with my work (a save of its own) or Cancel. */
    askToReplace(handle, question) {
      const seen = this.stampOf(handle);   // (what you agree to replace)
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
      [['cancel', 'editor.cancel', () => {}], ['overwrite', 'editor.fileChangedOverwrite', () => this.runSave(async () => this.saveInto(handle, null, { stamp: await seen, ask: () => this.askToReplace(handle, question) }))]].forEach(([choice, key, action]) => {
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
      try { const stamp = deck.getAttribute('data-saved-at'); return !!stamp && sessionStorage.getItem(SESSION_KEYS.fileBound) === stamp; } catch (error) { return false; }
    },
    /** The remembered file holds something else than this page (changed outside the editor, or another copy with the
        same name): nothing is written until you choose: pick the file, replace it anyway, or save a new file. */
    askWhereToSave(handle, unconfirmed) {
      const seen = this.stampOf(handle);   // (what you agree to replace)
      const dialog = this.openDialog(ui(unconfirmed ? 'editor.fileUnconfirmedTitle' : 'editor.fileChangedTitle'), { icon: 'alert' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = ui(unconfirmed ? 'editor.fileUnconfirmedNote' : 'editor.fileChangedNote', { file: saveFileName() });
      const buttons = document.createElement('div');
      buttons.className = 'editor-buttons';
      buttons.style.gridColumn = '1 / -1';
      [['pick', 'editor.fileChangedPick', () => this.runSave(() => this.pickAndSave())], ['overwrite', unconfirmed ? 'editor.fileSaveIntoIt' : 'editor.fileChangedOverwrite', () => this.runSave(async () => this.saveInto(handle, null, { stamp: await seen, ask: () => this.askWhereToSave(handle, unconfirmed) }))],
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
    /** Writes the work into `handle` as part of `save` (one is made here when the caller has none: locked for this file); this file: the page then opens it again (reloadAfterSave). True when it was written. */
    async saveInto(handle, save, seen) {
      let written = false;
      const work = async inSave => { written = (await this.writeInto(handle, inSave, seen)) === true; };
      if (save) await work(save); else await saveTransaction(work, handle.name === saveFileName());   // (also a new talk's own file)
      return written;
    },
    /** A file's size and time now ('' when it cannot be read): tells whether it changed while a question waited. */
    async stampOf(handle) {
      const file = await this.readHandle(handle);
      return file ? file.size + ':' + file.lastModified : '';
    },
    /** The write itself, inside `save`: nothing is reloaded unless the write is confirmed. */
    async writeInto(handle, save, seen) {
      if (!(await this.allowWriting(handle))) { showToast(ui('editor.notAllowed')); return; }
      if (seen && (await this.stampOf(handle)) !== seen.stamp) { seen.ask(); return; }   // (saved again meanwhile, by another tab: asked anew)
      const savedAt = new Date().toISOString();
      const fresh = this.ownsFreshFile(handle);   // (a fresh talk's own file: its first save, or a later one into it)
      const swaps = this.applied && this.applied.swaps ? { ...this.applied.swaps } : undefined;   // snapshot before the asynchronous write
      let savedHtml = '';
      try {
        // a file with another name is a separate presentation: it gets a deck id of its own (not a fresh talk's own file: it keeps the talk's id)
        savedHtml = handle.name === currentFileName() || fresh ? this.serialize({ savedAt }) : this.serialize({ newFile: true });
        await save.write(handle, savedHtml);
      } catch (error) {
        await this.sayWriteFailed(handle, savedHtml, error);
        return;
      }
      saves.maybeLanded.clear();   // (an earlier save of this tab restored outside the editor is a change, not our own write)
      saves.maybeLanded.add(textFingerprint(savedHtml));   // (written and closed: still known as ours when the browser cannot keep its record)
      if (fresh) { await this.bindFreshFile(handle, savedHtml, savedAt, save.revision); return true; }
      if (handle.name !== currentFileName()) { showToast(ui('editor.savedElsewhere', { file: handle.name })); return true; }
      this.fileHandle = handle;
      await editorFiles.set('file', handle);
      const written = await this.readHandle(handle);   // (its size and time: the next Save knows the file is untouched without reading it)
      await editorFiles.set('fileSaved', { savedAt, print: textFingerprint(savedHtml), size: written && written.size, modified: written && written.lastModified });   // (the next Save checks the file against this)
      await this.reloadAfterSave(savedAt, save.revision, swaps);   // (only after the write is confirmed; Earlier versions keeps the file once the page is back: finishSaveAfterReload)
      return true;
    },
    /** A write failed. When the save window had already emptied the file, the text it should hold goes to the Downloads folder: the talk is never only in this page. */
    async sayWriteFailed(handle, html, error, isCopy) {
      const now = await Promise.race([this.readHandle(handle), new Promise(done => setTimeout(done, CONFIG.editor.storageWaitMs))]);   // (a drive that stopped answering must not keep the editor waiting)
      if (!html || !now || now.size) { showToast(ui('editor.saveFailed', { error: String(error.message || error).replace(/\.$/, '') }), null, isCopy ? undefined : { label: ui('cmd.saveAs'), run: () => this.saveAs() }); return; }   // (after a failed copy, Save as would make another kind of file)
      downloadFile(handle.name, html, 'text/html');
      showToast(ui('editor.fileEmptied', { file: handle.name, error: error.message }));
    },
    /** Round 291: whether `handle` is the own file of a fresh talk (Start fresh or From my notes in the shipped example): the file it was saved into before, or any new name its first save picks. */
    ownsFreshFile(handle) {
      const bound = boundFreshFile();
      if (bound) return bound.handle === handle || bound.name === handle.name;
      return !!freshFileName() && handle.name !== currentFileName();
    },
    /** Round 291: a fresh talk was written into its own file: that file is now the one Save writes into (same deck id, no save window
        next time). This page stays the example's address, so nothing is reloaded: the status bar and the window title name the new file. */
    async bindFreshFile(handle, savedHtml, savedAt, savedRevision) {
      const written = await this.readHandle(handle);
      const record = { savedAt, print: textFingerprint(savedHtml), size: written && written.size, modified: written && written.lastModified };
      const bound = boundFreshFile(), first = !bound;
      const savedId = (this.model.getElementById('deck').getAttribute('data-deck-id') || 'deck').replace(/[^\w-]/g, '') || 'deck';
      this.freshFile = { handle, name: handle.name, record, deckId: this.model.getElementById('deck').getAttribute('data-deck-id') };
      this.fileHandle = handle;
      editorTabLock.rebind();
      const there = editorStore('files', savedId);   // (where the file itself finds its save target when it is opened later: never the example's own record)
      await there.set('file', handle);
      await there.set('fileSaved', record);
      if ((this.revision || 0) === (savedRevision || 0)) {   // (nothing changed while it was written: the work is saved)
        this.cleanHtml = this.serialize();
        this.cleanPrint = undefined;
        this.dirty = false;
        await this.removeOwnDraft();   // (the draft is in the file now)
      }
      this.downloadedRevision = undefined;
      this.renderStatus();
      this.savedPulse();
      if (first) showToast(ui('editor.savedFreshFile', { file: handle.name, current: currentFileName() }));
      else announce(ui('editor.saved', { file: handle.name }), true);
      runSafely('first steps', () => { editorFirstRun.savedSeen = true; editorFirstRun.update(); });   // (no reload tells it: the step is ticked here)
      editorVersions.keepSaved(savedHtml, savedAt, { deck: savedId, file: handle.name, parent: bound ? bound.record.savedAt : fileLineage() });   // (the talk's own history)
    },
    /** The page opens the saved file again (the editor comes back on the same slide). Only when the reloaded
        page carries this save's stamp are the browser's own copies of settings and the draft cleared
        (finishSaveAfterReload, at start-up): if Save wrote into another file of the same name, nothing is lost. */
    async reloadAfterSave(savedAt, savedRevision, swaps) {
      this.savedAhead = false;   // (this save's own draft writes say for themselves whether they are kept)
      // the draft is kept until the reloaded page proves it is the saved file, then removed (only the work it holds); a draft that
      // already holds all the work is not written again (for a big file that is a long write)
      if (this.draftPending || this.draftFailed || !this.wroteDraft) await this.flushDraft(); else await this.lastDraftWrite;
      const savedId = (this.model.getElementById('deck').getAttribute('data-deck-id') || 'deck').replace(/[^\w-]/g, '') || 'deck';
      if (savedId !== DECK_ID) {   // (Start fresh gave the deck a new id: the reloaded page finds the file to save into under that one)
        const there = editorStore('files', savedId);
        for (const key of ['file', 'fileSaved']) { const value = await editorFiles.get(key); if (value !== undefined) await there.set(key, value); }
      }
      this.dirty = false;
      this.reloading = true;   // (no other save starts now; edits stay blocked until the page is gone)
      try {
        const reopen = JSON.stringify({ slide: this.selected ? this.selected.getAttribute('data-name') : '', path: editorCanvas.selectedPath ? editorCanvas.selectedPath.slice() : null, tab: this.panelTab, language: editorLanguages.code(), version: editorTalkView.route() ? editorTalkView.active : '', versionHide: editorTalkView.hide,
          savedAt, draftKey: draftKey(), draftDeck: DECK_ID, savedRevision, parent: fileLineage(), swaps: savedId === DECK_ID ? swaps : undefined, said: this.saidAfterReload || undefined });
        sessionStorage.setItem(SESSION_KEYS.reopenEditor, reopen);
        if (savedId !== DECK_ID) {   // (Start fresh gave the deck a new id: the reloaded page reads its keys under that one)
          sessionStorage.setItem(SESSION_KEYS.reopenEditor.replace(DECK_ID, savedId), reopen);
          const held = sessionStorage.getItem(SESSION_KEYS.heldImports);
          if (held) sessionStorage.setItem(SESSION_KEYS.heldImports.replace(DECK_ID, savedId), held);
        }
      } catch (e) { /* no session storage */ }
      this.savedPulse();   // ("Saved" shows at once; the reloaded page shows it again, so the blink has a face)
      await new Promise(resolve => setTimeout(resolve, 120));
      await editorVersions.idle();   // (a copy of the save before still being written)
      if ((this.revision || 0) > (savedRevision || 0)) {   // (work made while the save ran is not in the file: stored before the page goes, else it stays)
        this.dirty = true;
        await this.flushDraft();
        if (this.draftFailed) {   // (the page stays: it is that saved version with newer work, so Save knows its file and nothing older counts as saved)
          deck.setAttribute('data-saved-at', savedAt);
          this.cleanHtml = this.cleanPrint = undefined;
          this.savedAhead = savedId;   // (drafts written from here on are under the older file: they count as not kept until the next save)
          this.reloading = false;
          showToast(ui('editor.savedNotNewest'));
          return;
        }
        this.dirty = false;
      }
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
    /** Save a view-only copy with notes: no editor, but the presenter view and the speaker notes (for the presenter, not the audience). */
    async exportWithoutEditor() {
      editorCanvas.finishTyping();
      if (!editorNarration.beforeSave()) return;
      const picked = outputScope.current();   // (round 304: the slides of Share and export's bar, else the version the editor works in)
      const name = exportStem(picked.route) + '-with-notes.html';
      await this.writeNewFile(name, this.serialize({ withoutEditor: true, scope: outputScope.serializeScope(picked) }), true);
    },
    /** Export without presenter view (keeps the editor), or slides only (neither): a copy for one screen.
        parts.scope: { names, version, label, times } narrows it to those slides (exportScope; null: every slide); label goes into the file name. Without parts.scope: the outputs' slides (outputScope, round 304). */
    async exportWithout(parts) {
      editorCanvas.finishTyping();
      const slidesOnly = parts.editor && parts.presenter;
      if (!slidesOnly && !editorNarration.beforeSave()) return;
      if (parts.scope === undefined) parts = Object.assign({}, parts, { scope: outputScope.serializeScope(outputScope.current()) });
      const name = exportStem() + (parts.scope && parts.scope.label ? '-' + parts.scope.label : '') + (slidesOnly ? '-slides.html' : '-without-presenter.html');
      await this.writeNewFile(name, this.serialize({ withoutEditor: !!parts.editor, withoutPresenter: !!parts.presenter, withoutNotes: slidesOnly, scope: parts.scope }), !!parts.editor);
    },
    /** Save as new file: a separate presentation with its own deck id; `scoped` (Share and export's colleague card, round 304): only the outputs' slides (outputScope). */
    async saveAs(scoped) {
      editorCanvas.finishTyping();
      if (this.saveBlockedByWindow() || !editorNarration.beforeSave()) return;   // (a take still being kept would be missing from the copy)
      const picked = scoped === true ? outputScope.current() : null;
      const name = (editor.sharedName ? editor.sharedName.replace(/\.html?$/i, '') : exportStem()) + (picked && picked.route ? '-' + fileSlug(picked.route.name) : '') + '-copy.html';
      editor.sharedName = null;
      await this.writeNewFile(name, this.serialize({ newFile: true, scope: picked ? outputScope.serializeScope(picked) : null }));
    },
    /** Opens the copy just saved (its own HTML) in a new tab, as the people who get it will see it; its address is freed after a minute. */
    previewSaved(html) {
      if (!this.openHtmlTab(html, '')) showToast(ui('toast.popupBlockedTab'));
    },
    /** The open file was picked for a copy, and the browser has emptied it by now: the whole presentation goes back into it, never the copy (which lacks the editor, notes or slides).
        It is a Save: the page opens it again, so drafts and the next Save know the file. `page`: the work is a new talk with a file of its own, and this is the page's file: it gets its own text back. */
    async putBackOpenFile(handle, page) {
      editorShare.pending = null;   // (Share and export made nothing)
      const said = ui(page ? 'editor.copyOverPage' : 'editor.copyOverSource', { file: handle.name });
      let done = false, whole = '';
      if (page || editorNarration.state !== 'idle' || editorNarration.taking) try {   // (a recording runs: no reload)
        whole = page ? '<!doctype html>' + originalHtml() : await packedTextsOf(this.serialize());
        await saveTransaction(save => save.write(handle, whole), false);
        saves.maybeLanded.clear();   // (an earlier write is no longer in the file: putting it back outside the editor is a change)
        saves.maybeLanded.add(textFingerprint(whole));   // (the next Save knows this write as its own: no "changed outside" question)
        const bound = page ? null : boundFreshFile(), file = bound ? await this.readHandle(handle).catch(() => null) : null;
        if (file) Object.assign(bound.record, { print: textFingerprint(whole), size: file.size, modified: file.lastModified });   // (also after a reload)
        done = true;
      } catch (error) { await this.sayWriteFailed(handle, whole, error); }
      else {
        this.saidAfterReload = said;
        try { await this.runSave(async () => { this.takeBrowserSettings(); done = await saveTransaction(save => this.saveInto(handle, save), false); });   // (no lock: another tab that saves now must not leave the emptied file empty)
        } finally { this.saidAfterReload = null; }
      }
      if (done) showToast(said);
      return false;
    },
    /** Writes a copy (a download where the browser cannot save into files). noEditor: the copy has no editor, so the toast must not say to keep working on it. */
    async writeNewFile(suggestedName, html, noEditor, made) {
      const preview = noEditor ? { label: ui('editor.previewSaved'), run: () => this.previewSaved(html) } : undefined;   // (a copy for viewing: see it as they will)
      if (!this.canWriteFiles()) {
        const packed = await packedTextsOf(html);
        const size = downloadFile(suggestedName, packed, 'text/html');
        if (made) made(size, true);
        document.dispatchEvent(new CustomEvent('deck-file-made', { detail: { size: new Blob([packed]).size } }));
        showToast(noEditor ? ui('editor.downloadedCopy', { file: suggestedName }) : ui(editorTouch.isMobile() ? 'editor.downloadedMobile' : 'editor.downloaded', { file: suggestedName }), null, preview);
        return true;
      }
      const handle = await this.pickFile(suggestedName);
      if (!handle) return false;
      const open = handle !== PICKER_FAILED && await this.isOpenFile(handle);
      if (open === 'stop') { editorShare.pending = null; showToast(ui(boundFreshFile() || freshFileName() ? 'editor.sameNameStoppedTalk' : 'editor.sameNameStopped', { file: handle.name })); return false; }
      if (open) return this.putBackOpenFile(handle, open === 'page');
      html = await packedTextsOf(html);   // (after the save window: it needs the click behind it)
      if (handle === PICKER_FAILED) {   // (the browser would not open its save window: the copy goes to the Downloads folder)
        const size = downloadFile(suggestedName, html, 'text/html');
        if (made) made(size, true);
        document.dispatchEvent(new CustomEvent('deck-file-made', { detail: { size: new Blob([html]).size } }));
        showToast(ui('editor.savedToDownloads', { file: suggestedName }), null, preview);
        return true;
      }
      try {
        await saveTransaction(save => save.write(handle, html), false);
        if (made) made(new Blob([html]).size, false);
        document.dispatchEvent(new CustomEvent('deck-file-made', { detail: { size: new Blob([html]).size } }));   // (a new file, written and closed: Share and export notes what was made, and how big; a plain Save makes nothing new)
        showToast(ui(noEditor ? 'editor.savedViewCopy' : 'editor.savedElsewhere', { file: handle.name, size: fileSizeText(new Blob([html]).size) }), null, preview);   // (a copy without the editor is for viewing: the work goes on here; round 301: its name and size)
        return true;
      } catch (error) {
        await this.sayWriteFailed(handle, html, error, true);
        return false;
      }
    },
