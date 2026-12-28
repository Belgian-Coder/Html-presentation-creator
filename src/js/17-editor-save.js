//@ Section 17: editor methods for saving (buildCopy, serialize, locks; choosing where to save and Save as are in 17-editor-save-pick).
//@ inside: const editor = { ... } (from 17-editor-undo)
//@ uses: cloneWithEmptied, dropUnusedEffectCss, dropLeftOutData, fileBlockAt, dataBlocks, deckLanguages, copyThemeOnly, keepActiveThemeOnly, packedTextsOf, editor, showToast, ui, CONFIG, currentFileName, deck, editorCanvas, scenes, textFingerprint, editorRoutes, editorTools, SESSION_KEYS, DECK_ID, editorStore, markInterface, editorShare, freshFileName, saveFileName, editorForm, editorNarration, fileLineage (from 01b-data-blocks, 13-copy-policy, 17-editor-file-shrink, 17-editor-core-editor, 17-editor-core, 03c-interface, 02-state, 18-editor-canvas, 17-editor-routes, 19-tools-animations-2, 20e-editor-share, 04-texts, 01-config, 17-editor-storage, 20g-editor-form)
//@ where: editor-only
    /* ---- Saving ---- */
    /** A copy of the model made for the destination `options` name (see COPY_POLICY), up to the point where unused files are dropped:
        this browser's settings written in, only the slides chosen, everything private to other destinations taken out. Returns { copy, held, parts, …, files } (files: the ASSETS of the copy when they differ from the model's, else null). */
    buildCopy(options) {
      const { scope, narrated, notesTranscript, reshape } = options || {};
      const broken = dataBlocks.keptFor(this.model);   // (data blocks that could not be read when the file was opened: written back as they were, never emptied)
      // the big texts (fonts, icons, the program, the style sheet, the files) stay out of the copy: it holds short markers
      // (not the ones the copy is read from: the themes, interface texts and block masters, whose files pruning must see)
      // that are put back in the written text, so a draft does not clone, write and join megabytes on every change
      const held = [], parts = [], nonce = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);   // (a marker no slide can hold: a text or an attribute writes "&" as "&amp;", and the nonce is new on every copy)
      this.model.querySelectorAll('script, style').forEach(element => {
        const text = element.firstChild;
        if (!text || element.childNodes.length !== 1 || text.nodeType !== Node.TEXT_NODE || text.data.length < 100000 || /^(deckThemes|deckUiTexts|deckBlocks)$/.test(element.id) || (scope && element.id === 'deckTables')) return;
        held.push({ element, text, data: text.data, marker: '@@deck-part&' + nonce + '-' + held.length + '@@' });
      });
      held.forEach(item => { item.text.data = item.marker; });
      let copy;
      try { copy = cloneWithEmptied(this.model); } finally { held.forEach(item => { item.text.data = item.data; }); }
      held.forEach(item => { if (item.element.id !== 'deckAssets') parts.push([item.marker, item.data]); });
      const files = options && !reshape && !options.newDeck ? runSafely('editor: browser settings', () => this.browserSettingsInto(copy), null) : null;   // (a draft and the file's own text do not: they say what the editor holds)
      if (reshape) reshape(copy);   // (New presentation: the clone becomes a fresh deck, then goes through the same policy and pruning as every copy)
      applyGlobalSettingsTo(copy, options && options.theme, copyDestinations(options).size === 1);   // (only 'all': a file the author keeps (Save, Save as) keeps its interface texts packed)
      if (scope) narrowToSlides(copy, scope.names, !!scope.version, scope.times);
      if (scope && scope.minutes) copy.getElementById('deck').setAttribute('data-talk-minutes', String(scope.minutes));   // (the version's own length)   // only the slides chosen (Save a copy with the slides only…); their pictures stay, the others' go with the pruning
      else if (scope && scope.version) copy.getElementById('deck').removeAttribute('data-talk-minutes');
      const transcriptsBefore = narrated && notesTranscript ? this.transcriptSlides(copy) : 0;
      if (narrated && notesTranscript) editorNarration.bakeTranscripts(copy);   // (a slide with a narration but no captions keeps its notes as its transcript, before the notes go)
      const destinations = copyDestinations(options);
      if (!destinations.has('new')) dataBlocks.restore(copy, broken, held.map(item => item.element.id));   // (a new presentation keeps the blocks just written for it; before the policy: a private block still leaves a shared copy; a block held out as a marker comes back with its own text)
      const removed = applyCopyPolicy(copy, destinations);   // (what left, row by row: the receipt of a Save a copy window shows it, editorCopyReceipt)
      const dropped = scope && dropLeftOutData(copy, this.model, scope.names);   // (before pruning the masters' pictures)
      if (options && options.talkMinutes) this.setTalkAttribute(options.talkMinutes, copy);   // (New presentation's own talk length: the policy took the old one)
      editorRoutes.writeIds(copy.getElementById('deck'));   // talk versions from before ids get theirs
      renumberSlideBanners(copy);
      return { copy, held, parts, destinations, broken, removed, files, dropped, transcriptsBefore };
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
    /** How many slides of a document hold a transcript, in the original or only in a translation. */
    transcriptSlides(doc) { return Array.from(doc.querySelectorAll('#stage > section.scene')).filter(scene => Array.from(scene.attributes).some(attribute => /^data-transcript(-|$)/.test(attribute.name))).length; },
    /** The id of the talk in the editor (Start fresh gives it a new one before the page knows it). */
    ownDeckId() { const own = this.model && this.model.getElementById('deck'); return ((own && own.getAttribute('data-deck-id')) || '').replace(/[^\w-]/g, '') || DECK_ID; },
    /** The copy for `options` as serialize writes it, before it becomes text: buildCopy, then the language baked in, the unused files, the marks of the destination, the other themes and fonts.
        Gives buildCopy's answer plus `assets` (the files kept; null: an ASSETS block that could not be read keeps them all) and `left` (what these steps took out: { translations, languages, themes, faces, transcripts, effects, effectBytes }); the receipt reads it (editorCopyReceipt). */
    finishCopy(options) {
      const { newFile, savedAt, previewCopy, review, narrated, showPack } = options || {};
      const built = this.buildCopy(options), { copy, held, parts, destinations, broken, files } = built;
      const bakedLanguage = this.bakedLanguageOf(options), left = { translations: 0, languages: [], themes: 0, faces: 0, transcripts: 0, effects: 0, effectBytes: 0 };
      if (narrated && options.notesTranscript) left.transcripts = Math.max(0, this.transcriptSlides(copy) - built.transcriptsBefore);   // (notes kept as the transcript of a narration without captions)
      const copyDeck = copy.getElementById('deck'), view = destinations.has('view'), noPresenter = destinations.has('noPresenter');
      if (savedAt) copyDeck.setAttribute('data-saved-at', savedAt);   // to check after the reload
      copyDeck.removeAttribute('data-open-language');   // (an author's file never keeps it: only the copy made now may carry it)
      const openLanguage = this.openLanguageOf(options, destinations);
      if (openLanguage) copyDeck.setAttribute('data-open-language', openLanguage);   // (a show pack or any copy: all translations stay, the talk opens in the language shown when it was saved until a viewer picks another)
      if (previewCopy) copyDeck.setAttribute('data-preview-copy', options.stem || exportStem());   // "Play from here": no editor there; its value names the files it saves (a video, a take)
      if (bakedLanguage) {   // one language written into the slides, the others and the list taken out (before the unused files go)
        const original = (copy.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase();
        left.translations = Array.from(copy.getElementById('stage').querySelectorAll('*')).filter(element => Array.from(element.attributes).some(attribute => /^data-tr-/.test(attribute.name))).length;
        left.languages = [original].concat(deckLanguages.parse(copyDeck).map(entry => entry.code)).filter((code, at, all) => code !== bakedLanguage && all.indexOf(code) === at);
        editorLanguages.bake(copy, bakedLanguage);
      }
      const assetsBlock = copy.getElementById('deckAssets'), heldAssets = held.find(item => item.element.id === 'deckAssets');
      let assets;
      const brokenAssets = broken.has('deckAssets') && !destinations.has('new') ? (destinations.size > 1 || (options && options.scope) ? withoutUnusedFiles(broken.get('deckAssets'), copy) : broken.get('deckAssets')) : '';   // (a copy for others: the private recordings and the files of left-out slides still leave it)
      if (assetsBlock && broken.has('deckAssets') && !destinations.has('new')) {   // (an ASSETS block that could not be read: its own text, every picture in it kept; a new presentation takes only the files it uses)
        if (heldAssets) parts.push([heldAssets.marker, brokenAssets]); else assetsBlock.textContent = brokenAssets;
        keepNewFilesOf(copy, files || readAssetsOf(this.model), broken.get('deckAssets'));   // (pictures added or replaced since: on their slides themselves)
      } else if (assetsBlock && heldAssets) parts.push([heldAssets.marker, assetsBlockText(assets = pruneAssetsOf(copy, files || readAssetsOf(this.model), this.model))]);   // (unused files dropped; the text is built from the saved lines)
      else writeAssetsOf(copy, assets = pruneAssetsOf(copy, files || readAssetsOf(copy), this.model));
      if (newFile || previewCopy || view || noPresenter || destinations.has('new')) giveNewDeckId(copy, destinations.has('new'));
      if (narrated) {   // (a narrated copy plays by itself after a Start click)
        copyDeck.setAttribute('data-narrated', '');
        copyDeck.setAttribute('data-narrated-id', Math.random().toString(36).slice(2, 10) + Date.now().toString(36));   // (its lesson progress is kept under this id, so two narrated copies never share it)
      }
      if (review) { copyDeck.setAttribute('data-review', ''); copyDeck.setAttribute('data-review-of', this.ownDeckId().replace(/-copy-[a-z0-9]+$/, '')); }   // (a copy for review)
      if (view) copyDeck.setAttribute('data-no-editor', '');
      if (view && showPack) copyDeck.setAttribute('data-show-pack', '');   // (the audience copy of a show pack: only this copy prints itself at #print-pdf)
      if (noPresenter) copyDeck.setAttribute('data-no-presenter', '');
      if (view && copyThemeOnly.on()) left.themes = keepActiveThemeOnly(copy);   // (a copy for others: Look offers the theme it was made with, and only that theme's fonts go with it)
      const faces = text => (text.match(/@font-face\s*\{/g) || []).length;
      if (view) {
        const heldCustomCss = held.find(item => item.element.id === 'deckCustomCss');
        const fonts = copy.getElementById('deckFonts');
        if (fonts && !held.some(item => item.element.id === 'deckFonts')) { const all = faces(fonts.textContent); fonts.textContent = usedFontFaces(fonts.textContent, copy, heldCustomCss ? heldCustomCss.data : undefined); left.faces = all - faces(fonts.textContent); }   // (a small font block is not held aside: its unused fonts go too)
        parts.forEach(part => { if (held.some(item => item.marker === part[0] && item.element.id === 'deckFonts')) { const all = faces(part[1]); part[1] = usedFontFaces(part[1], copy, heldCustomCss ? heldCustomCss.data : undefined); left.faces = all - faces(part[1]); } });   // (only the fonts it uses; the icons go with the editor)
      }
      if (view) { const effects = dropUnusedEffectCss(copy, held.filter(item => !/gzip/.test(item.element.getAttribute('type') || '')).map(item => item.data)); left.effects = effects.count; left.effectBytes = effects.bytes; }   // (round 256, lean copies: the looks of the effects no slide uses go, as the editor's code does)
      const had = this.model.getElementById('deck'), has = copy.getElementById('deck');
      left.said = ['data-transcripts', 'data-rehearsal-audio', 'data-optional-chapters'].filter(name => had && has && had.hasAttribute(name) && !has.hasAttribute(name));   // (narrowToSlides takes them out too, before COPY_POLICY counts)
      if (built.dropped) left.said.push('deckTables');   // (the receipt groups tables and block masters)
      return Object.assign(built, { assets: assets || null, left });
    },
    /** The model as an HTML file for a destination (finishCopy), unused files dropped. */
    serialize(options) {
      const { copy, parts, destinations } = this.finishCopy(options);
      // Put back the held texts in one pass, without interpreting replacement patterns in them.
      const restore = (html, list) => {
        if (!list.length) return html;
        let joined = '', from = 0;
        list.map(([marker, text]) => [html.indexOf(marker), marker, text]).filter(item => item[0] >= 0).sort((a, b) => a[0] - b[0]).forEach(([at, marker, text]) => { joined += html.slice(from, at) + text; from = at + marker.length; });
        return joined + html.slice(from);
      };
      if (!destinations.has('view') && !destinations.has('noPresenter')) return restore(serializeDocument(copy), parts);
      // Slides and data can quote the program's delimiters. Keep them out of both cuts, including any big texts inside them.
      const kept = [], nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
      const hold = node => {
        const marker = '@@deck-keep-' + nonce + '-' + kept.length + '@@';
        kept.push([marker, restore(node.outerHTML, parts)]);
        node.replaceWith(marker);
      };
      for (const id of ['stage', 'slideTemplates']) {
        const node = copy.getElementById(id);
        if (node) hold(node);
      }
      copy.querySelectorAll('head title, script[id], style[id]').forEach(node => { if (node.localName === 'title' || node.id.startsWith('deck')) hold(node); });
      // Mask only the delimiter in attributes, leaving quoting and escaping to the browser.
      const token = '@@deck-only-' + nonce + '@@';
      copy.querySelectorAll('*').forEach(node => {
        for (const { name, value } of Array.from(node.attributes)) {
          if (value.includes('-ONLY-')) node.setAttribute(name, value.replaceAll('-ONLY-', token));
        }
      });
      let html = restore(serializeDocument(copy), parts);   // (an unpacked main script or style sheet has its marks inside the big text)
      if (destinations.has('view')) html = html.replace(markedPart('EDITOR'), '');
      if (destinations.has('noPresenter')) html = html.replace(markedPart('PRESENTER'), '');
      return restore(html.replaceAll(token, '-ONLY-'), kept);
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
    /** The file Save writes into, as far as this browser knows it. A fresh talk's own file counts only while the work is still that talk (another new talk, or Undo of Start fresh: it is a file of its own). */
    async ownHandle() {
      if (!boundFreshFile() && freshFileName()) return null;   // (a new talk not saved yet: its first Save makes a file of its own, never the example's)
      const fresh = this.freshFile, left = !!fresh && this.fileHandle === fresh.handle && !boundFreshFile();
      return (!left && this.fileHandle) || await editorFiles.get('file');
    },
    /** Whether `handle`, just picked in the save window, is the file that is open here: the one Save writes into, or one with this file's name that holds this page. An empty one with that name may be the open file (the browser empties a file as soon as it is picked) or a new one for somebody else: the person says which ('stop': neither, nothing is written). */
    async isOpenFile(handle) {
      try {
        const own = await this.ownHandle(), talk = !!boundFreshFile() || !!freshFileName();   // (talk: the work is a new talk, with its own file or not saved yet; this page's file is then another one, answered as 'page')
        if (own && this.handleBound(own)) { if (await own.isSameEntry(handle)) return true; if (!talk && this.fileHandle === own) return false; }   // (only a handle this page wrote rules others out: a remembered one may be another tab's, on another copy)
        if (own && own.name === currentFileName() && await own.isSameEntry(handle)) return true;   // (not the same one: it may be remembered from another folder)
        if (handle.name !== currentFileName()) return false;
        const file = await handle.getFile();
        if (file.size) return await this.isThisPage(file) && (talk ? 'page' : true);
        const answer = await askChoice(ui('editor.sameNameAsk', { file: handle.name }), [['stop', 'editor.sameNameStop'], ['open', 'editor.sameNameOpen'], ['copy', 'editor.sameNameCopy']], 'stop');
        return answer === 'stop' ? 'stop' : answer === 'open' && (talk ? 'page' : true);
      } catch (error) { return handle.name === currentFileName() ? 'stop' : false; }   // (which file it is cannot be told: nothing is written)
    },
    /** Whether a remembered file is this page's file, by what is in it now: 'same' (the version this page shows),
        'changed' (same name, other content: changed outside the editor, or another copy of the file) or 'none'
        (another name, no permission, or gone). A name and a time are not enough: two copies can share both. */
    async fileCheck(handle) {
      const bound = boundFreshFile();
      if (handle && bound && handle === bound.handle) return this.freshFileCheck(handle, bound.record);
      if (!handle || handle.name !== currentFileName()) return 'none';
      if (!(await this.allowWriting(handle))) return 'none';   // a new session asks permission first (one click)
      const file = await this.readHandle(handle);
      if (!file) return 'none';
      return (await this.isThisPage(file)) ? 'same' : 'changed';
    },
    /** Round 291: fileCheck for a fresh talk's own file (bindFreshFile): 'same' while it holds what the last save wrote into it. */
    async freshFileCheck(handle, record) {
      if (!(await this.allowWriting(handle))) return 'none';
      const file = await this.readHandle(handle);
      if (!file) return 'none';
      if (record.size === file.size && record.modified === file.lastModified) return 'same';
      const print = textFingerprint(await file.text());
      return print === record.print || saves.maybeLanded.has(print) ? 'same' : 'changed';   // (or a write of this page that the record does not know)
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
        const mine = clone.querySelector('#' + id), at = fileBlockAt(text, id);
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
    /** Claude 1: a window with typed words only it holds (Edit captions, Slides from an outline) is open: a save reloads the page and would lose them, so it says to close it first. */
    saveBlockedByWindow() {
      const dialog = this.element && this.element.querySelector('.editor-dialog');
      if (!dialog || dialog.hidden) return false;
      const outline = dialog.querySelector('.outline-box textarea');
      if (!dialog.querySelector('.capedit') && !(outline && outline.value.trim())) return false;
      showToast(ui('editor.saveAfterWindow'));
      return true;
    },
    /** Save (Ctrl+S): one at a time (runSave), into this file (Chrome / Edge), or as a download where the browser cannot write files. */
    save() {
      if (machineTranslation.job) { showToast(ui('editor.saveAfterTranslate')); return Promise.resolve(); }   // (a save reloads the page: the run would end without a word)
      return !this.saveBlockedByWindow() && editorNarration.beforeSave() ? this.runSave(() => this.saveNow()) : Promise.resolve();
    },
    /** Runs one save after the one before has finished. While it runs, the work cannot change (blockEdits): what is
        written is all there is, so nothing done meanwhile can be lost when the page reopens the saved file. */
    runSave(work) {
      editorForm.flushPending();   // (a Form view effect change still waiting is part of what is saved)
      editorOutline.flush();   // (rows typed in Outline view too)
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
        let handle = await this.ownHandle();
        const check = handle ? await this.fileCheck(handle) : 'none';
        if (check === 'changed') { this.askWhereToSave(handle); return; }   // not the version this page shows: you choose
        if (check === 'none') handle = null;   // remembered for another file, or gone
        if (handle && !this.handleBound(handle)) { this.askWhereToSave(handle, true); return; }   // same content is not proof: which copy is it? you say so once per tab
        if (!handle) {
          // the save window opens straight from the click (a question first would use up the browser's permission)
          showToast(saveFileName() !== currentFileName() ? ui('editor.pickFreshFile', { file: saveFileName(), current: currentFileName() }) : ui('editor.pickThisFile', { file: currentFileName() }));   // (round 291: a fresh talk's first save suggests its own name)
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
      const name = saveFileName(), fresh = !!freshFileName();   // (round 291: a fresh talk downloads under its own name)
      downloadFile(name, html, 'text/html');
      this.downloadedRevision = this.revision || 0;   // (the status bar says the work was downloaded, until the next change)
      this.downloadedName = name;   // (and under which name: round 291, G2)
      this.downloadedDeck = fresh ? this.model.getElementById('deck').getAttribute('data-deck-id') : null;   // (a new talk's versions are kept under its own id: Earlier versions reads them there)
      if (fresh) runSafely('draft', () => this.flushDraft());   // (the draft knows it too: after a reload)
      runSafely('first steps', () => editorFirstRun.update());
      // (a download is never bound: a fresh talk's toast says this page stays the example and the downloaded file is the one to open)
      showToast(fresh ? ui('editor.downloadedFresh', { file: name, current: currentFileName() }) : instead ? ui('editor.savedToDownloads', { file: name }) : ui(editorTouch.isMobile() ? 'editor.downloadedMobile' : 'editor.downloaded', { file: name }));
      editorVersions.keepSaved(html, savedAt, fresh ? { deck: (this.model.getElementById('deck').getAttribute('data-deck-id') || 'deck').replace(/[^\w-]/g, '') || 'deck', file: name, parent: fileLineage() } : undefined);   // Earlier versions: after the download has started
    },
    /** Another tab is saving this file right now: nothing was written; Save a copy keeps your work, Try again waits for the other tab's save. */
    askSaveConflict() {
      const dialog = this.openDialog(ui('editor.saveBusyTitle'), { icon: 'alert' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = ui('editor.saveBusyNote', { file: saveFileName() });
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
