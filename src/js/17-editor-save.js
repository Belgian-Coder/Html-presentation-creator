//@ Section 17: editor methods for saving (buildCopy, serialize, write, locks, Save as, write a new file).
//@ inside: const editor = { ... } (from 17-editor-undo)
//@ uses: dropUnusedEffectCss, dataBlocks, deckLanguages, copyThemeOnly, keepActiveThemeOnly, packedTextsOf, editor, showToast, ui, CONFIG, currentFileName, deck, editorCanvas, scenes, textFingerprint, editorRoutes, editorTools, SESSION_KEYS, DECK_ID, editorStore, markInterface, editorShare (from 01b-data-blocks, 17-editor-file-shrink, 17-editor-core-editor, 17-editor-core, 03c-interface, 02-state, 18-editor-canvas, 17-editor-routes, 19-tools-animations-2, 20e-editor-share, 04-texts, 01-config, 17-editor-storage)
//@ where: editor-only
    /* ---- Saving ---- */
    /** A copy of the model made for the destination `options` name (see COPY_POLICY), up to the point where unused files are dropped:
        this browser's settings written in, only the slides chosen, everything private to other destinations taken out. Returns { copy, held, parts }. */
    buildCopy(options) {
      const { scope, narrated, notesTranscript, reshape } = options || {};
      const broken = dataBlocks.keptFor(this.model);   // (data blocks that could not be read when the file was opened: written back as they were, never emptied)
      // the big texts (fonts, icons, the program, the style sheet, the files) stay out of the copy: it holds short markers
      // (not the ones the copy is read from: the themes, interface texts and block masters, whose files pruning must see)
      // that are put back in the written text, so a draft does not clone, write and join megabytes on every change
      const held = [], parts = [], nonce = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);   // (a marker no slide can hold: a text or an attribute writes "&" as "&amp;", and the nonce is new on every copy)
      this.model.querySelectorAll('script, style').forEach(element => {
        const text = element.firstChild;
        if (!text || element.childNodes.length !== 1 || text.nodeType !== Node.TEXT_NODE || text.data.length < 100000 || /^(deckThemes|deckUiTexts|deckBlocks)$/.test(element.id)) return;
        held.push({ element, text, data: text.data, marker: '@@deck-part&' + nonce + '-' + held.length + '@@' });
      });
      held.forEach(item => { item.text.data = item.marker; });
      let copy;
      try { copy = this.model.cloneNode(true); } finally { held.forEach(item => { item.text.data = item.data; }); }
      held.forEach(item => { if (item.element.id !== 'deckAssets') parts.push([item.marker, item.data]); });
      if (reshape) reshape(copy);   // (New presentation: the clone becomes a fresh deck, then goes through the same policy and pruning as every copy)
      applyGlobalSettingsTo(copy, options && options.theme, copyDestinations(options).size === 1);   // (only 'all': a file the author keeps (Save, Save as) keeps its interface texts packed)
      if (scope) narrowToSlides(copy, scope.names, !!scope.version);   // only the slides chosen (Save a copy with the slides only…); their pictures stay, the others' go with the pruning
      if (narrated && notesTranscript) editorNarration.bakeTranscripts(copy);   // (a slide with a narration but no captions keeps its notes as its transcript, before the notes go)
      dataBlocks.restore(copy, broken, held.map(item => item.element.id));   // (before the policy: a private block still leaves a shared copy; a block held out as a marker comes back with its own text)
      const destinations = copyDestinations(options);
      const removed = applyCopyPolicy(copy, destinations);   // (what left, row by row: the receipt of a Save a copy window shows it, editorCopyReceipt)
      editorRoutes.writeIds(copy.getElementById('deck'));   // talk versions from before ids get theirs
      renumberSlideBanners(copy);
      return { copy, held, parts, destinations, broken, removed };
    },
    /** The one language a copy for `options` is written in ('' = every language stays): Save one language…, and a preview, a PDF or a cue sheet in the language shown. */
    bakedLanguageOf(options) { return options && options.language !== undefined ? options.language : options && options.previewCopy ? editorLanguages.code() : ''; },
    /** The language a copy for `options` opens in ('' = the original, or the viewer's own choice): a copy for someone else opens in the language shown when it was saved; never a file the author keeps working in (Save, Save as) nor a one-language copy. */
    openLanguageOf(options, destinations) {
      if (options && options.openLanguage !== undefined) return options.openLanguage;
      const { savedAt } = options || {}, view = destinations.has('view'), noPresenter = destinations.has('noPresenter');
      const copyMade = !!options && !options.newDeck && !savedAt && !this.bakedLanguageOf(options) && !!(view || noPresenter || options.review || options.narrated);   // (a copy without the editor, for someone else)
      return copyMade ? editorLanguages.code() : '';
    },
    /** The copy for `options` as serialize writes it, before it becomes text: buildCopy, then the language baked in, the unused files, the marks of the destination, the other themes and fonts.
        Gives buildCopy's answer plus `assets` (the files kept; null: an ASSETS block that could not be read keeps them all) and `left` (what these steps took out: { translations, languages, themes, faces, transcripts, effects, effectBytes }); the receipt reads it (editorCopyReceipt). */
    finishCopy(options) {
      const { newFile, savedAt, previewCopy, review, narrated, showPack } = options || {};
      const built = this.buildCopy(options), { copy, held, parts, destinations, broken } = built;
      const bakedLanguage = this.bakedLanguageOf(options), left = { translations: 0, languages: [], themes: 0, faces: 0, transcripts: 0, effects: 0, effectBytes: 0 };
      if (narrated && options.notesTranscript) left.transcripts = copy.querySelectorAll('#stage > section.scene[data-transcript]').length - this.model.querySelectorAll('#stage > section.scene[data-transcript]').length;   // (notes kept as the transcript of a narration without captions)
      const copyDeck = copy.getElementById('deck'), view = destinations.has('view'), noPresenter = destinations.has('noPresenter');
      if (savedAt) copyDeck.setAttribute('data-saved-at', savedAt);   // to check after the reload
      copyDeck.removeAttribute('data-open-language');   // (an author's file never keeps it: only the copy made now may carry it)
      const openLanguage = this.openLanguageOf(options, destinations);
      if (openLanguage) copyDeck.setAttribute('data-open-language', openLanguage);   // (a show pack or any copy: all translations stay, the talk opens in the language shown when it was saved until a viewer picks another)
      if (previewCopy) copyDeck.setAttribute('data-preview-copy', exportStem());   // "Play from here": no editor there; its value names the files it saves (a video, a take)
      if (bakedLanguage) {   // one language written into the slides, the others and the list taken out (before the unused files go)
        const original = (copy.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase();
        left.translations = Array.from(copy.getElementById('stage').querySelectorAll('*')).filter(element => Array.from(element.attributes).some(attribute => /^data-tr-/.test(attribute.name))).length;
        left.languages = [original].concat(deckLanguages.parse(copyDeck).map(entry => entry.code)).filter((code, at, all) => code !== bakedLanguage && all.indexOf(code) === at);
        editorLanguages.bake(copy, bakedLanguage);
      }
      const assetsBlock = copy.getElementById('deckAssets'), heldAssets = held.find(item => item.element.id === 'deckAssets');
      let assets;
      if (assetsBlock && broken.has('deckAssets')) {   // (an ASSETS block that could not be read: its own text, every picture in it kept)
        if (heldAssets) parts.push([heldAssets.marker, broken.get('deckAssets')]); else assetsBlock.textContent = broken.get('deckAssets');
      } else if (assetsBlock && heldAssets) parts.push([heldAssets.marker, assetsBlockText(assets = pruneAssetsOf(copy, readAssetsOf(this.model)))]);   // (unused files dropped; the text is built from the saved lines)
      else writeAssetsOf(copy, assets = pruneAssetsOf(copy, readAssetsOf(copy)));
      if (newFile || previewCopy || view || noPresenter || destinations.has('new')) giveNewDeckId(copy, destinations.has('new'));
      if (narrated) {   // (a narrated copy plays by itself after a Start click)
        copyDeck.setAttribute('data-narrated', '');
        copyDeck.setAttribute('data-narrated-id', Math.random().toString(36).slice(2, 10) + Date.now().toString(36));   // (its lesson progress is kept under this id, so two narrated copies never share it)
      }
      if (review) { copyDeck.setAttribute('data-review', ''); copyDeck.setAttribute('data-review-of', DECK_ID.replace(/-copy-[a-z0-9]+$/, '')); }   // (a copy for review)
      if (view) copyDeck.setAttribute('data-no-editor', '');
      if (view && showPack) copyDeck.setAttribute('data-show-pack', '');   // (the audience copy of a show pack: only this copy prints itself at #print-pdf)
      if (noPresenter) copyDeck.setAttribute('data-no-presenter', '');
      if (view && copyThemeOnly.on()) left.themes = keepActiveThemeOnly(copy);   // (a copy for others: Look offers the theme it was made with, and only that theme's fonts go with it)
      const faces = text => (text.match(/@font-face\s*\{/g) || []).length;
      if (view) parts.forEach(part => { if (held.some(item => item.marker === part[0] && item.element.id === 'deckFonts')) { const all = faces(part[1]); part[1] = usedFontFaces(part[1], copy); left.faces = all - faces(part[1]); } });   // (only the fonts it uses; the icons go with the editor)
      if (view) { const effects = dropUnusedEffectCss(copy, held.filter(item => !/gzip/.test(item.element.getAttribute('type') || '')).map(item => item.data)); left.effects = effects.count; left.effectBytes = effects.bytes; }   // (round 256, lean copies: the looks of the effects no slide uses go, as the editor's code does)
      return Object.assign(built, { assets: assets || null, left });
    },
    /** The model as an HTML file for a destination (finishCopy), unused files dropped. */
    serialize(options) {
      const { copy, parts, destinations } = this.finishCopy(options);
      let html = serializeDocument(copy);
      if (parts.length) {   // the big texts go back in (one pass, joined as they are used)
        let joined = '', from = 0;
        parts.map(([marker, text]) => [html.indexOf(marker), marker, text]).filter(item => item[0] >= 0).sort((a, b) => a[0] - b[0]).forEach(([at, marker, text]) => { joined += html.slice(from, at) + text; from = at + marker.length; });
        html = joined + html.slice(from);
      }
      // a copy to share without the editor and/or the presenter view: the code between their marks goes (EDITOR-ONLY, PRESENTER-ONLY; build.py --without does the same)
      if (destinations.has('view')) html = html.replace(markedPart('EDITOR'), '');
      if (destinations.has('noPresenter')) html = html.replace(markedPart('PRESENTER'), '');
      return html;
    },
    /** True when this browser can write into a file on disk (and the page is not in a frame). */
    canWriteFiles() { return window.top === window && typeof window.showSaveFilePicker === 'function'; },
    /** Asks where to save a file; null when cancelled; PICKER_FAILED when the browser would not open the window (no click behind it, a blocked frame): the caller saves a download instead. */
    async pickFile(suggestedName) {
      try {
        const handle = await window.showSaveFilePicker({ suggestedName, types: [{ description: ui('editor.fileType'), accept: { 'text/html': ['.html'] } }] });
        return handle;
      } catch (error) {
        if (error && error.name === 'AbortError') { editorShare.pending = null; return null; }   // AbortError: the window was closed (Share and export made nothing)
        return PICKER_FAILED;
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
    /** True when the browser lets the editor write into `handle` (it may ask). */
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
    /** Removes the notice that a save is taking long. */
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
        this.blockEvent = event => { if (event.target instanceof Element && event.target.closest('.save-stalled, a[download]')) return; event.preventDefault(); event.stopImmediatePropagation(); };   // (the Cancel of a save that hangs works, and the save's own download link)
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
    /** The work of Save: into this file, or as a download where the browser cannot write files. */
    async saveNow() {
      editorCanvas.finishTyping();
      this.takeBrowserSettings();   // also what changed in Settings while the editor was open
      if (!this.canWriteFiles()) { this.downloadWork(false); return; }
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
    /** Saves the work as a download (a browser that cannot write files, or one that would not open the save window: instead). */
    downloadWork(instead) {
      const savedAt = new Date().toISOString();   // (the stamp: Earlier versions knows the downloaded file's line)
      const html = this.serialize({ savedAt });
      downloadFile(currentFileName(), html, 'text/html');
      this.downloadedRevision = this.revision || 0;   // (the status bar says the work was downloaded, until the next change)
      runSafely('first steps', () => editorFirstRun.update());
      showToast(instead ? ui('editor.savedToDownloads', { file: currentFileName() }) : ui(editorTouch.isMobile() ? 'editor.downloadedMobile' : 'editor.downloaded', { file: currentFileName() }));
      editorVersions.keepSaved(html, savedAt);   // Earlier versions: after the download has started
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
      if (handle === PICKER_FAILED) { this.downloadWork(true); return; }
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
      try { const stamp = deck.getAttribute('data-saved-at'); return !!stamp && sessionStorage.getItem(SESSION_KEYS.fileBound) === stamp; } catch (error) { return false; }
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
      const savedId = (this.model.getElementById('deck').getAttribute('data-deck-id') || 'deck').replace(/[^\w-]/g, '') || 'deck';
      if (savedId !== DECK_ID) {   // (Start fresh gave the deck a new id: the reloaded page finds the file to save into under that one)
        const there = editorStore('files', savedId);
        for (const key of ['file', 'fileSaved']) { const value = await editorFiles.get(key); if (value !== undefined) await there.set(key, value); }
      }
      this.dirty = false;
      this.reloading = true;   // (no other save starts now; edits stay blocked until the page is gone)
      try {
        const reopen = JSON.stringify({ slide: this.selected ? this.selected.getAttribute('data-name') : '', path: editorCanvas.selectedPath ? editorCanvas.selectedPath.slice() : null, tab: this.panelTab, language: editorLanguages.code(), savedAt, draftKey: draftKey(), savedRevision, parent: fileLineage() });
        sessionStorage.setItem(SESSION_KEYS.reopenEditor, reopen);
        if (savedId !== DECK_ID) {   // (Start fresh gave the deck a new id: the reloaded page reads its keys under that one)
          sessionStorage.setItem(SESSION_KEYS.reopenEditor.replace(DECK_ID, savedId), reopen);
          const held = sessionStorage.getItem(SESSION_KEYS.heldImports);
          if (held) sessionStorage.setItem(SESSION_KEYS.heldImports.replace(DECK_ID, savedId), held);
        }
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
    /** Save a view-only copy with notes: no editor, but the presenter view and the speaker notes (for the presenter, not the audience). */
    async exportWithoutEditor() {
      editorCanvas.finishTyping();
      const name = exportStem() + '-with-notes.html';
      await this.writeNewFile(name, this.serialize({ withoutEditor: true }), true);
    },
    /** Export without presenter view (keeps the editor), or slides only (neither): a copy for one screen.
        parts.scope: { names, version, label } narrows it to those slides (exportScope); label goes into the file name. */
    async exportWithout(parts) {
      editorCanvas.finishTyping();
      const slidesOnly = parts.editor && parts.presenter;
      const name = exportStem() + (parts.scope && parts.scope.label ? '-' + parts.scope.label : '') + (slidesOnly ? '-slides.html' : '-without-presenter.html');
      await this.writeNewFile(name, this.serialize({ withoutEditor: !!parts.editor, withoutPresenter: !!parts.presenter, withoutNotes: slidesOnly, scope: parts.scope }), !!parts.editor);
    },
    /** Save as new file: a separate presentation with its own deck id. */
    async saveAs() {
      editorCanvas.finishTyping();
      const name = (editor.sharedName ? editor.sharedName.replace(/\.html?$/i, '') : exportStem()) + '-copy.html';
      editor.sharedName = null;
      await this.writeNewFile(name, this.serialize({ newFile: true }));
    },
    /** Opens the copy just saved (its own HTML) in a new tab, as the people who get it will see it; its address is freed after a minute. */
    previewSaved(html) {
      if (!this.openHtmlTab(html, '')) showToast(ui('toast.popupBlockedTab'));
    },
    /** Writes a copy (a download where the browser cannot save into files). noEditor: the copy has no editor, so the toast must not say to keep working on it. */
    async writeNewFile(suggestedName, html, noEditor) {
      const preview = noEditor ? { label: ui('editor.previewSaved'), run: () => this.previewSaved(html) } : undefined;   // (a copy for viewing: see it as they will)
      if (!this.canWriteFiles()) {
        downloadFile(suggestedName, await packedTextsOf(html), 'text/html');
        showToast(noEditor ? ui('editor.downloadedCopy', { file: suggestedName }) : ui(editorTouch.isMobile() ? 'editor.downloadedMobile' : 'editor.downloaded', { file: suggestedName }), null, preview);
        return true;
      }
      const handle = await this.pickFile(suggestedName);
      if (!handle) return false;
      html = await packedTextsOf(html);   // (after the save window: it needs the click behind it)
      if (handle === PICKER_FAILED) {   // (the browser would not open its save window: the copy goes to the Downloads folder)
        downloadFile(suggestedName, html, 'text/html');
        showToast(ui('editor.savedToDownloads', { file: suggestedName }), null, preview);
        return true;
      }
      try {
        await saveTransaction(save => save.write(handle, html), false);
        document.dispatchEvent(new CustomEvent('deck-file-made', { detail: { size: new Blob([html]).size } }));   // (a new file, written and closed: Share and export notes what was made, and how big; a plain Save makes nothing new)
        showToast(ui(noEditor ? 'editor.savedViewCopy' : 'editor.savedElsewhere', { file: handle.name }), null, preview);   // (a copy without the editor is for viewing: the work goes on here)
        return true;
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error.message }));
        return false;
      }
    },
