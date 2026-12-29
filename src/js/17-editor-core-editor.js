//@ Section 17: the start of `editor`: the picker answer, model, open and close, browser settings and talk times (undo, redo and drafts: 17-editor-undo).
//@ uses: draftStrip, settingsPanel, addEditorStyles, fitStageToWindow, phoneView, dataBlocks, readPackedJson, CONFIG, editorCanvas, editorDrafts, deck, showToast, draftKey, imageSwaps, editorCode, editorInk, outputStem, translationMarks, editorLanguages, slideComponents, applyInterfaceTexts, whenIdle, editorRoutes, talkRoutes, timePlan, editorForm, editorStore, downloadFile, editorVersions, editorNotesPane (from 17-editor-draft-strip, 13-settings-panel-2, 21-audience-window, 16c-phone-view, 01b-data-blocks, 01-config, 18-editor-canvas, 17-editor-storage, 02-state, 03c-interface, 15-images, 20e-editor-code, 17-editor-ink, 03-helpers, 17-editor-translate-run, 17-editor-languages, 07-cover-title, 13-files-import, 17-editor-versions, 04-texts, 03-helpers-data, 17-editor-routes, 10-talk-routes, 10-timer, 20g-editor-form, 20f-editor-notes-pane)
//@ where: editor-only
  /** What editor.pickFile answers when the browser would not open its save window (the caller saves a download instead). */
  const PICKER_FAILED = { pickerFailed: true };

  const editor = {
    element: null,
    model: null,              // the document being edited
    selected: null,           // the model <section> on the canvas
    dirty: false,             // changes that are not in the file yet
    history: [],              // snapshots for undo
    future: [],               // snapshots for redo
    htmlCache: new WeakMap(), // node -> its HTML, so a snapshot only serialises what changed
    changedNodes: Object.assign(new WeakSet(), { add(node) { WeakSet.prototype.add.call(this, node); editor.slideChanged.set(node, ++editor.slideStamp); } }),   // (a slide also remembers when it last changed: slideChanged)
    slideChanged: new WeakMap(),
    slideStamp: 0,
    draftTimer: null,
    draftWrites: 0,           // draft writes still running (see flushDraft)
    fileHandle: null,         // the file Save writes into (Chrome / Edge)
    panelTab: 'slide',
    redrawParts: new Set(),   // the panel and/or slide list to draw soon (redrawSoon)

    /** True while the editor is shown. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** The stage of the model (the file being edited). */
    modelStage() { return this.model.getElementById('stage'); },
    /** The slides of the model, in order. */
    modelScenes() { return Array.from(this.modelStage().querySelectorAll(':scope > section.scene')); },
    /** The layouts of + New slide (the SLIDE TEMPLATES block of the model). */
    templateScenes() {
      const block = this.model.getElementById('slideTemplates');
      return block ? Array.from(block.content.querySelectorAll('section.scene')) : [];
    },
    /** How many layouts + New slide offers: its "All" count (the layouts and the blank slide), also said by the welcome tips and the tour. */
    layoutCount() { return this.layoutScenes().length + 1; },
    /** The layouts that have a tile in + New slide: all but the second slide of a pair (data-pair-of: the morph's "after"; the first slide adds both). */
    layoutScenes() { return this.templateScenes().filter(scene => !scene.hasAttribute('data-pair-of')); },
    /** The pictures and videos of the model (the ASSETS block). */
    modelAssets() { return readAssetsOf(this.model); },
    /** The animations of the model (the ANIMATIONS block): { name: definition }. */
    animations() {
      return JSON.parse(JSON.stringify(dataBlocks.read('deckAnimations', {}, this.model)));   // (a copy: callers change it, then save it)
    },
    /** Your own text styles (the TEXT STYLES block): { key: { name, values } }. */
    textStyles() {
      return JSON.parse(JSON.stringify(dataBlocks.read('deckTextStyles', {}, this.model)));   // (a copy: callers change it, then save it)
    },
    /** Writes your own text styles into the TEXT STYLES block (made after the ANIMATIONS block in an older file). */
    saveTextStyles(styles) {
      let block = this.model.getElementById('deckTextStyles');
      const animations = this.model.getElementById('deckAnimations');
      if (!block && animations) {   // a file from before v55: the block goes right after the ANIMATIONS block
        block = this.model.createElement('script');
        block.setAttribute('type', 'application/json');
        block.id = 'deckTextStyles';
        animations.after(this.model.createTextNode('\n'), block);
      }
      if (block) block.textContent = '\n' + JSON.stringify(styles, null, 2).replace(/</g, '\\u003c') + '\n';   // (a "</script>" in a name never ends the block)
    },
    /** Writes the animations into the ANIMATIONS block. */
    saveAnimations(definitions) {
      let block = this.model.getElementById('deckAnimations');
      if (!block) return;
      block.textContent = '\n' + JSON.stringify(definitions, null, 2).replace(/</g, '\\u003c') + '\n';
    },

    /* ---- Opening and closing ---- */
    async open(sceneName) {
      addEditorStyles();   // (round 256: held back at start; in before anything of the editor shows)
      if (sync.isAudience) return;
      if (deck.hasAttribute('data-preview-copy')) { showToast(ui('editor.previewCopy')); return; }   // "Play from here" tab
      const audience = !boothMode.on && !narratedPlay.on && peerWindow();   // (an audience window left open after the presenter view closed: one press closes it and opens the editor)
      if (audience) { showToast(ui('editor.notWhilePresenting'), null, { label: ui('editor.closeAudienceWindow'), run: () => { try { audience.close(); } catch (error) { /* gone already */ } setTimeout(() => { if (!peerWindow()) this.open(sceneName); }, 150); } }); return; }
      if (peerWindow() || boothMode.on || narratedPlay.on) { showToast(ui('editor.notWhilePresenting')); return; }
      if (window.top !== window) showToast(ui('editor.embeddedNote'));
      closePresenterView();
      settingsPanel.close();
      if (!this.isOpen()) this.titleBefore = document.title;
      if (!this.isOpen()) this.returnFocus = focusReturn.take(this.element);   // (Close gives the keyboard back to it)
      if (!this.isOpen()) this.enterTheme();
      boothMode.stop();
      readAloud.stopWords();
      readAloud.stop();   // (Read aloud of the slide ends: no voice or caption behind the editor)
      liveCamera.stopAll();   // (the camera of the talk goes off)
      if (hasPresenterView()) demoMode.forget();
      stage.querySelectorAll('.fx-livescreen').forEach(el => liveScreen.stop(el));   // (screen sharing and the microphone never run behind the editor)
      stage.querySelectorAll('.fx-applause').forEach(el => applauseMeter.stopListening(el));
      if (!this.model || this.modelLoading) await (this.modelLoading || (this.modelLoading = this.loadModel().finally(() => { this.modelLoading = null; })));   // (a second E press waits for the same question)
      dataBlocks.remember(this.model);   // (the data blocks that cannot be read as opened: every save writes their text back, also after a change made to one)
      await Promise.all([...EDITOR_PACKED_BLOCKS.map(id => readPackedJson(id, this.model)), readPackedJson('deckIconLibrary')]);   // the packed data blocks, unpacked once (read at once from then on: packedJsonNow)
      await imageSwaps.loading;   // (pictures swapped in this browser that are still being read)
      this.takeBrowserSettings();
      runSafely('translation marks', () => translationMarks.markUnmarked(this.model, editorLanguages.list().map(entry => entry.code)));   // (translations of an older file: checked as they are, so a later edit of the original shows them as changed)
      if (!this.element) this.build();
      this.element.hidden = false;
      this.openedAt = performance.now();   // (round 302: an Esc in the first moments asks again before it closes the editor: onEscapeKey)
      editorWelcome.expect();   // (an Esc or a click before the start screen would show: it stays away; from the moment the editor shows)
      deck.classList.add('is-editing');
      phoneView.check();   // (round 251: a zoomed-in laptop's words beside the slide, and their first-time tip, go: zoom reading never applies while editing)
      editorTabLock.take();   // (another tab editing this file: a warning, here and there)
      runSafely('dock layout', () => editorCommands.applyLayout());   // (the window may have another size than when it closed: docks and the message centre follow)
      phoneView.hideStageWords(null);   // (the phone's aria-hidden marks on the live slide come off: the editor has its own slide)
      stage.inert = true;   // (the slides behind the editor leave the accessibility tree: the editor's own slide is its one main part)
      runSafely('form view', () => editorForm.onOpen());   // a phone opens in the form view (section 20g)
      if (!document.hidden) await new Promise(done => requestAnimationFrame(() => setTimeout(done)));   // (the editor's bars are painted first, the slide in the next task: no long task)
      if (!this.isOpen()) return;   // (closed meanwhile)
      runSafely('notes row at first', () => editorNotesPane.openWhenRoom());   // (before the slide is drawn: the editor is laid out once, with the row)
      const wanted = this.modelScenes().find(scene => scene.getAttribute('data-name') === (sceneName || (currentScene() && currentScene().dataset.name)));
      this.select(wanted || this.modelScenes()[0], true);   // (drawn once below, after the code tab has the file's CSS)
      editorCode.onOpen();   // the page shows the file's own CSS as the editor has it (section 20e)
      this.renderAll(null, 'open');   // the slide and the status
      menuMode.mode();   // (decided before the start screen notes this browser as toured: a new browser keeps its Simple menus)
      this.openInSteps([   // the rest one task each, after a frame each (no task keeps a click waiting long); what you see first: the start screen (round 302: first, so it never comes a second after a key), the list and the panel
        () => runSafely('welcome', () => editorWelcome.onOpen()),   // the first time in this browser: the start screen and coach marks (section 20e); before the slow steps below, so it shows at once
        () => { if (this.redrawParts.has('list')) this.renderSlideList(); },   // (drawn already, e.g. by a redraw after a change: not again)
        () => { if (this.redrawParts.has('panel')) this.renderPanel(); },
        () => {   // the file as it was opened (with this browser's settings written in): a draft is only kept when the work differs from it
          if (this.cleanHtml === undefined && !this.dirty) this.cleanHtml = this.serialize();
          if (this.cleanHtml !== undefined) editorVersions.keepWhenOpened(this.cleanHtml);   // Earlier versions: "When you opened it"
        },
        () => { editorHelp.onOpen();   // What's new, once after an update (section 20e)
        },
      ]);
    },
    /** Runs the opening's other `steps` one per task, each after a frame was painted, while this opening's editor stays open. */
    openInSteps(steps) {
      const ticket = this.openTicket = (this.openTicket || 0) + 1;
      const next = () => requestAnimationFrame(() => setTimeout(() => {
        if (ticket !== this.openTicket || !this.isOpen()) return;
        runSafely('editor: open', steps.shift());
        if (steps.length) next();
      }));
      next();
    },
    /** Close asked for by the author (Esc twice, Close): with changes not in the file yet, a question first: keep editing, save, or close (the draft waits). */
    async askToClose() {
      if (!this.element || this.element.hidden) return;
      dropToasts();   // ("Press Esc again to close the editor." has done its work: the question or the close follows)
      if (!this.dirty) { this.close(); return; }
      editorCanvas.finishTyping();
      editorCommands.hideTextBar();   // (the bold/italic bar of a title in edit stays below the question)
      if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
      const choice = await askChoice(ui(this.draftFailed ? 'editor.closeAskNoDraft' : 'editor.closeAsk'), [['save', 'editor.closeAskSave'], ['stay', 'editor.closeAskStay'], ['close', 'editor.closeAskClose']], 'stay', this.element.querySelector('.editor-bar [data-action="close"]'));   // (Save is the main button; the question hangs under the Close button)
      if (choice === 'save') this.save();
      else if (choice === 'close') this.close();
      else this.focusRegion(0, true);
    },
    /** Closes the editor: dialogs, menus and tours end, the presentation shows the slide that was being edited. */
    close() {
      if (!this.element) return;
      editorTour.end();
      editorWelcome.onClose();
      if (aiWriting.proof && aiWriting.proof.controller) aiWriting.proof.controller.abort();   // (the proofreading of Check my slides stops)
      editorTools.stopPlaying();   // (a ▶ Play on the canvas ends: no media keeps sounding, the run-time animation style goes)
      editorEffects.endPreview();   // (so does an effect's preview box)
      this.escapeAt = 0;
      this.closeDialog();
      if (editorCommands.spell) editorCommands.stopSpelling();
      editorCommands.closeMenu();
      editorMotion.closeEase();   // (the pop-ups take their page listeners with them: else they eat the talk's keys)
      editorTimeline.closeEaseMenu();
      editorLayers.closeHistory();
      editorMotion.setDrawing(false);
      editorCode.onClose();
      const formField = document.activeElement;
      if (formField && editorForm.element && editorForm.element.contains(formField)) formField.blur();   // (a Form view field written when left, and its waiting change: in before the draft)
      editorForm.flushPending();
      editorCanvas.finishTyping();
      runSafely('outline view', () => editorOutline.commit());   // (words typed in the Outline view in its pause are written first: the slides and the draft have them)
      this.flushDraft();
      const editedName = this.selected && this.selected.getAttribute('data-name');
      const versionId = editorTalkView.route() ? editorTalkView.active : '';   // (round 304: the talk presents the version the editor worked in; chosen while the editor is open, so its new versions are found)
      if (versionId !== talkRoutes.activeId()) runSafely('talk version', () => talkRoutes.choose(versionId));
      this.element.hidden = true;
      document.dispatchEvent(new CustomEvent('editor-closed'));   // (panels that follow the editor, the AI assistant, close)
      deck.classList.remove('is-editing');
      fitStageToWindow();   // (the window may have been resized while the editor was open)
      editorTabLock.drop();
      stage.inert = false;
      const at = editedName ? scenes.findIndex(scene => scene.getAttribute('data-name') === editedName) : -1;
      if (at >= 0 && at !== state.currentIndex) goToSlide(at);   // (the talk opens on the slide you were editing)
      editorTouch.onClose();   // (the touch wording, the toast room and the history step of a sheet go with the editor)
      if (this.dirty || boundFreshFile()) { this.leaveTheme(); draftStrip.show(); }   // (round 286: the page shows the file, in the file's theme; the strip offers the work back; round 301: also a fresh talk saved into its own file)
      slideComponents.resume();   // (a theme picked in the editor: the slide on screen fits its cover title now, the others in free moments)
      focusReturn.restore(this.returnFocus);   // the control that opened the editor, or the slides
      this.returnFocus = null;
      if (this.titleBefore) document.title = this.titleBefore;   // the presentation's own title again
    },
    /** Opening: the theme the page shows without the work is remembered (closing with unsaved work puts it back), and the work's own theme comes back on screen. */
    enterTheme() {
      draftStrip.hide();
      this.themeAtOpen = JSON.stringify(settingsPanel.themeState());   // (the page's theme now, also one picked in Settings while the work waited)
      if (this.draftTheme !== undefined) { settingsPanel.putThemeState(JSON.parse(this.draftTheme)); this.draftTheme = undefined; }
    },
    /** Closing with unsaved work: the theme follows the slides, so the page shows the file's theme; the work keeps its own for the next opening (draftTheme). */
    leaveTheme() {
      const now = JSON.stringify(settingsPanel.themeState());
      if (this.themeAtOpen === undefined || now === this.themeAtOpen) return;
      this.draftTheme = now;
      settingsPanel.putThemeState(JSON.parse(this.themeAtOpen));
    },
    /** The theme the work has, as kept in its draft: on screen while editing, else the one closing put aside. */
    workTheme() { return this.draftTheme !== undefined ? this.draftTheme : JSON.stringify(settingsPanel.themeState()); },
    /** Discard (the strip after closing): the unsaved work and its draft go; the next opening starts from the file; the page keeps the file's theme. */
    async discardWork() {
      (this.history || []).forEach(step => { if (step.inkTaken) ink.bringBack(step.inkTaken); });   // (drawings Keep drawings took from the talk: the file that would hold them is not saved)
      if (this.savedAhead) {   // (the file is newer than this page: it is opened again, not put back to the older text; the draft goes first and the note of that save says so: old browser settings are cleared as after any save, no editor, nothing discarded comes back)
        clearTimeout(this.draftTimer);
        Object.assign(this, { draftPending: false, dirty: false, draftFailed: false });
        await this.lastDraftWrite;
        await editorDrafts.remove(draftKey());
        if (this.restoredDraftKey) await this.dropRestoredDraft();
        try {
          [SESSION_KEYS.reopenEditor, SESSION_KEYS.reopenEditor.replace(DECK_ID, this.savedAhead)].forEach(key => {
            const note = sessionStorage.getItem(key);
            if (note) sessionStorage.setItem(key, JSON.stringify(Object.assign(JSON.parse(note), { discarded: true })));
          });
        } catch (e) { /* no session storage */ }
        location.reload();
        return;
      }
      clearTimeout(this.draftTimer);
      this.draftPending = false;
      const writing = this.draftWrites > 0 ? this.lastDraftWrite : null;
      if (this.restoredDraftKey) await this.dropRestoredDraft();
      Object.assign(this, { model: null, selected: null, dirty: false, history: [], future: [], wroteDraft: false, draftFailed: false, cleanHtml: undefined, cleanPrint: undefined, draftTheme: undefined, themeAtOpen: undefined, applied: null, fileHandle: null, freshFile: null, freshDeckId: null, freshNameSlide: null, freshTalks: undefined, restoredDraftKey: undefined, htmlCache: new WeakMap() });   // (first: an E press during the waits below opens the file, not the work)
      if (writing) await writing;
      await editorDrafts.remove(draftKey());
      draftStrip.hide();
      showToast(ui('editor.discarded'));
    },
    /** The file as it was opened, or a draft kept from before (only a draft of this same file version). One question about
        the newest draft (older ones, of another tab or an earlier visit, are only counted): continue with it, keep it
        for later, or discard them all. The older ones may be another tab's own work: they stay until discarded or too old. */
    async loadModel() {
      this.model = await (this.preparedModel || parseOriginalInSteps()).catch(() => new DOMParser().parseFromString(originalHtml(), 'text/html'));
      this.preparedModel = null;
      this.dropOpenLanguage(this.model);
      this.restoreSlideClipboard();
      // (a draft of another version of the file is not offered: it stays under its own key for that version)
      const drafts = await readDrafts();
      this.draftsOff = !!editorStorage.stalledAt;   // (the browser's storage did not answer: no drafts to offer, none kept; the status line says so)
      if (!drafts.length) return;
      const { key, draft, earlier } = drafts[0];
      const at = new Date(draft.at), today = at.toDateString() === new Date().toDateString();
      const what = await draftSummary(draft).catch(() => '');   // (which work it is: its first title and its number of slides)
      const choice = await askAboutDraft(today ? formatClockTime(at) : at.toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), drafts.length - 1, earlier ? what + ' ' + ui('editor.draftBeforeSave') : what, earlier);   // (not from today: the day too)
      if (choice === 'copy') {   // work of before the last save, as a file of its own: the file keeps that save, the draft stays
        const name = editorVersions.downloadName(draft.at);
        downloadFile(name, editorVersions.separateCopy(await draftText(draft)), 'text/html');   // (a deck id of its own, as a downloaded version)
        showToast(ui('editor.draftCopied', { file: name }));
        return;
      }
      if (choice === 'discard') { for (const old of drafts) await editorDrafts.remove(old.key); return; }
      if (choice !== 'restore') return;   // "Not now": every draft stays for the next time (only age removes them: pruneDrafts)
      const model = new DOMParser().parseFromString(await draftText(draft), 'text/html');
      if (!['deck', 'stage', 'deckAssets'].every(id => model.getElementById(id))) {   // a cut-off or damaged draft: said so, removed, the file opens
        showToast(ui('editor.draftUnreadable'));
        await editorDrafts.remove(key);
        return;
      }
      this.dropOpenLanguage(model);
      this.model = model;
      this.dirty = true;
      if (typeof draft.theme === 'string' && draft.theme !== JSON.stringify(settingsPanel.themeState())) settingsPanel.putThemeState(JSON.parse(draft.theme));
      // the file as it was opened when the draft was made (its fingerprint): work brought back to it is no change
      if (typeof draft.clean === 'string' && !earlier) this.cleanPrint = draft.clean;   // (work from before the last save is never "the file as it is")
      // this draft is this page's own now (under its key: it goes when the work is back to the file or saved)
      // (moved in one step: a full disk has no room for both. When it fails, the draft stays under its key until this page has written its own: restoredDraftKey)
      const moved = key === draftKey() || await editorDrafts.move(key, draftKey(), Object.assign({}, draft, { rev: 0 })) !== undefined;
      this.restoredDraftKey = moved ? undefined : key;
      await this.takeFreshTalk(draft.fresh);
      this.wroteDraft = moved;
      this.draftFailed = !moved;
      livePages.start();
    },
    /** A restored draft of a new talk made from the example: its name rule and, when it was saved, its own file again (freshTalkDraft). */
    async takeFreshTalk(fresh) {
      if (!fresh || !fresh.id) return;
      this.freshDeckId = fresh.id;
      this.freshNameSlide = fresh.slide;
      if (fresh.downloaded) this.downloadedDeck = fresh.downloaded;   // (its earlier versions are under its own id)
      if (!fresh.file) return;
      const there = editorStore('files', fresh.file.replace(/[^\w-]/g, '') || 'deck');
      const handle = await there.get('file'), record = fresh.record || {};   // (the save the draft goes on from, never the file's last one: a newer save there is then seen as changed, and asked about)
      if (!handle) return;
      this.freshFile = { handle, name: handle.name, record, deckId: fresh.file };
      this.fileHandle = handle;
    },
    /** A file opened for editing loses data-open-language (a copy's mark: the author's own file never keeps it). */
    dropOpenLanguage(model) { const element = model && model.getElementById('deck'); if (element) element.removeAttribute('data-open-language'); },
    /** The file read for the editor ahead, in a free moment once the Edit button is approached (prepareEditorSoon): E then opens without that wait. */
    prepare() {
      addEditorStyles();   // (round 256: its bars are laid out ahead, warmEditorFonts)
      if (this.model || this.preparedModel || this.modelLoading || deck.classList.contains('is-editing')) return;
      this.preparedModel = parseOriginalInSteps();   // (a promise: short tasks, so a click meanwhile does not wait)
      this.preparedModel.then(() => [...EDITOR_PACKED_BLOCKS, 'deckIconLibrary'].forEach(id => readPackedJson(id)), () => {});   // (unpacked once, in the background: the editor finds them ready)
      whenIdle(() => { if (!this.element) runSafely('editor fonts', warmEditorFonts); });   // (the editor's first frame does not wait for its fonts and words)
    },
    /** Times, texts and images changed in this browser (Settings, Texts drawer, image swap) go into the
        model; a slide or text changed in the editor since is left alone (applySlideSettingsTo checks that).
        With undo steps from before, what comes in is a step of its own: Ctrl+Z of an older one would take it out unseen, and Save would then forget it. */
    takeBrowserSettings() {
      const steps = !!((this.history && this.history.length) || (this.future && this.future.length)), before = steps ? this.snapshot() : null, applied = this.applied || (this.applied = { estimates: {}, texts: {}, swaps: {} });
      if (!applied.routes) applied.routes = {};
      const taken = JSON.stringify(applied);
      runSafely('editor: browser settings', () => {
        // each change is taken once: a later edit in the editor is never overwritten by an older browser value
        const times = storage.read(CONFIG.storageKeys.estimates) || {};
        Object.keys(times).forEach(name => {
          if (applied.estimates[name] === times[name]) return;
          applied.estimates[name] = times[name];
          const scene = this.modelScenes().find(candidate => candidate.getAttribute('data-name') === name);
          if (scene && Number.isFinite(times[name])) scene.setAttribute('data-estimate', times[name]);
        });
        if (this.putTimesBack) this.putTimesBack(applied, times, this.modelScenes(), this.model);
        const routes = editorRoutes.routes(), takenRoutes = applied.routes;   // (round 252: a version's times kept in this browser (a rehearsal used as its times) go into its "times", once)
        const takeRoute = route => { const kept = talkRoutes.cleanTimes(storage.read(timePlan.routeKey(route.id))), mark = kept && JSON.stringify(kept); if (!kept || takenRoutes[route.id] === mark) return false; takenRoutes[route.id] = mark; route.times = Object.assign({}, route.times, kept); return true; };
        if (routes.map(takeRoute).some(Boolean)) editorRoutes.write(routes);
        const talk = storage.read(CONFIG.storageKeys.talkMinutes);   // (the talk length of Settings › Talk › Talk length)
        if (Number.isFinite(talk) && applied.talk !== talk) { applied.talk = talk; this.setTalkAttribute(talk); }
        const texts = slideTexts.savedFor(applied.texts);
        const newTexts = Object.keys(texts).filter(key => applied.texts[key] !== JSON.stringify(texts[key]));
        if (newTexts.length) slideTexts.writeInto(this.model, newTexts, applied.texts);
        newTexts.forEach(key => { applied.texts[key] = JSON.stringify(texts[key]); });
        const newSwaps = Array.from(imageSwaps.swapped.keys()).filter(key => applied.swaps[key] !== swapMark(imageSwaps.swapped.get(key)));
        if (newSwaps.length && !dataBlocks.keptFor(this.model).has('deckAssets')) {   // (an ASSETS block that cannot be read: a swap stays in this browser, not taken)
          // only a swap that went into the model is "taken": Save retires taken swaps, so one that did not fit stays in this browser
          imageSwaps.writeInto(this.model, newSwaps).forEach(key => { applied.swaps[key] = swapMark(imageSwaps.swapped.get(key)); });
        }
      });
      this.htmlCache = new WeakMap();   // the logo and slides may have changed: the next snapshot reads them again
      if (before && JSON.stringify(applied) !== taken) {
        this.nextLabel = ui('editor.historyOutside');
        try { this.record(before); } finally { this.nextLabel = null; }
      }
    },
    /** Times and a talk length taken in earlier and reset since (with the editor closed): the file's go back, unless edited here since. */
    putTimesBack(applied, times, sceneList, doc) {
      sceneList.forEach(scene => {
        const name = scene.getAttribute('data-name');
        if (!timePlan.putBack || !timePlan.putBack.has(name) || hasOwn(times, name) || !hasOwn(applied.estimates, name) || scene.getAttribute('data-estimate') !== String(applied.estimates[name])) return;
        const index = scenes.findIndex(one => one.dataset.name === name), own = index < 0 ? undefined : scenes[index].dataset.estimate;
        if (own === undefined) scene.removeAttribute('data-estimate'); else scene.setAttribute('data-estimate', own);
        delete applied.estimates[name];
      });
      const deckElement = doc.getElementById('deck');
      if (timePlan.talkPutBack && storage.read(CONFIG.storageKeys.talkMinutes) === null && Number.isFinite(applied.talk) && (parseInt(deckElement.getAttribute('data-talk-minutes'), 10) || 0) === applied.talk) {
        this.setTalkAttribute(parseInt(deck.dataset.talkMinutes, 10) || 0, doc);
        delete applied.talk;
      }
    },
    /** Round 319: what takeBrowserSettings would take now, written into `copy` (a copy to share, before Save took it; the model and its undo steps stay as they are).
        Returns the files of the copy when a picture was swapped, else null. */
    browserSettingsInto(copy) {
      const applied = Object.assign({ estimates: {}, texts: {}, swaps: {}, routes: {} }, this.applied), copyDeck = copy.getElementById('deck'), copyStage = copy.getElementById('stage');
      if (!copyDeck || !copyStage) return null;
      const times = storage.read(CONFIG.storageKeys.estimates) || {};
      applied.estimates = Object.assign({}, applied.estimates);
      if (this.putTimesBack) this.putTimesBack(applied, times, Array.from(copyStage.querySelectorAll('section.scene[data-name]')), copy);
      copyStage.querySelectorAll('section.scene[data-name]').forEach(scene => {
        const name = scene.getAttribute('data-name');
        if (hasOwn(times, name) && Number.isFinite(times[name]) && applied.estimates[name] !== times[name]) scene.setAttribute('data-estimate', times[name]);
      });
      const routes = parseJsonOr(copyDeck.getAttribute('data-routes'), null);
      const takeRoute = route => { const kept = route && typeof route.id === 'string' && talkRoutes.cleanTimes(storage.read(timePlan.routeKey(route.id))); if (!kept || applied.routes[route.id] === JSON.stringify(kept)) return false; route.times = Object.assign({}, route.times, kept); return true; };
      if (Array.isArray(routes) && routes.map(takeRoute).some(Boolean)) copyDeck.setAttribute('data-routes', JSON.stringify(routes));
      const talk = storage.read(CONFIG.storageKeys.talkMinutes);
      if (Number.isFinite(talk) && applied.talk !== talk) this.setTalkAttribute(talk, copy);
      const texts = slideTexts.savedFor(applied.texts), newTexts = Object.keys(texts).filter(key => applied.texts[key] !== JSON.stringify(texts[key]));
      if (newTexts.length) slideTexts.writeInto(copy, newTexts, applied.texts);
      const newSwaps = Array.from(imageSwaps.swapped.keys()).filter(key => applied.swaps[key] !== swapMark(imageSwaps.swapped.get(key)));
      if (!newSwaps.length || dataBlocks.keptFor(this.model).has('deckAssets')) return null;
      const files = readAssetsOf(this.model);
      imageSwaps.putInto(copyStage, files, newSwaps);
      return files;
    },
    /** Times set in Settings into the slides ({ name: seconds }), or with `routeId` into that talk version's times: ONE undo step (none when nothing changes). */
    writeEstimates(secondsByName, label, routeId) {
      if (routeId) { editorRoutes.writeTimes(routeId, secondsByName, label); return; }
      const applied = this.applied || (this.applied = { estimates: {}, texts: {}, swaps: {} });
      Object.assign(applied.estimates, secondsByName);   // (takeBrowserSettings takes them only once)
      if (timePlan.putBack) Object.keys(secondsByName).forEach(name => timePlan.putBack.delete(name));   // (set again after a reset: the next save keeps these)
      const changing = this.modelScenes().filter(scene => hasOwn(secondsByName, scene.getAttribute('data-name')) && scene.getAttribute('data-estimate') !== String(secondsByName[scene.getAttribute('data-name')]));
      if (changing.length) this.settingsEdit(label || ui('editor.historyTimes'), () => changing.forEach(scene => {
        scene.setAttribute('data-estimate', String(secondsByName[scene.getAttribute('data-name')]));
        this.changedNodes.add(scene);
      }));
    },
    /** The planned times the slides hold now: { name: seconds } (a slide without one is left out). */
    writtenTimes() { return Object.fromEntries(this.modelScenes().filter(scene => scene.hasAttribute('data-estimate')).map(scene => [scene.getAttribute('data-name'), parseInt(scene.getAttribute('data-estimate'), 10) || 0])); },
    /** The slides that are presented (no backup or skipped slides). */
    presentedScenes(scenes = this.modelScenes()) { return scenes.filter(scene => !scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup')); },
    /** New planned times ({ name: seconds }) that make the presented `scenes` last `minutes` (timers keep their length). */
    fittedTimes(scenes, minutes) { return fitEstimates(this.fitSlides(scenes), minutes); },
    /** The presented slides as fitEstimates takes them: [{ name, seconds, fixed }] (a slide with a timer is fixed). */
    fitSlides(scenes) { return this.presentedScenes(scenes).map(scene => ({ name: scene.getAttribute('data-name'), seconds: plannedSeconds(scene), fixed: timerSecondsOf(scene) > 0 })); },
    /** Check my slides' Fit to N min: the planned times scaled to the talk length, ONE undo step; the times set in this browser give way.
        When the timers leave too little room, the times get as short as they can and a toast says how long the talk still is. */
    fitTimesTo(minutes) {
      const times = this.fittedTimes(this.modelScenes(), minutes), least = fitMinimum(this.fitSlides(this.modelScenes()));
      if (least.shortest > minutes * 60) showToast(ui('editor.checkTimeTooShort', { timers: formatMinutesSeconds(least.timers), shortest: formatMinutesSeconds(least.shortest) }));
      this.writeEstimates(times, ui('editor.checkFitTime', { minutes }));
      this.forgetBrowserTimes(Object.keys(times));
    },
    /** The times Settings kept in this browser for these slides are dropped: the file's time wins from now on. */
    forgetBrowserTimes(names) {
      const times = storage.read(CONFIG.storageKeys.estimates) || {};
      if (!names.some(name => hasOwn(times, name))) return;
      names.forEach(name => { delete times[name]; });
      storage.write(CONFIG.storageKeys.estimates, Object.keys(times).length ? times : null);
    },
    /** The talk length set in Settings into the file (data-talk-minutes): ONE undo step. */
    writeTalkMinutes(minutes) {
      timePlan.talkPutBack = false;   // (set again after a reset: the next save keeps it)
      (this.applied || (this.applied = { estimates: {}, texts: {}, swaps: {} })).talk = minutes;
      this.settingsEdit(ui('editor.historyTalkLength'), () => this.setTalkAttribute(minutes));
    },
    /** Writes the planned length of the talk on the deck of `doc` (the model; no minutes: removes it). */
    setTalkAttribute(minutes, doc = this.model) {
      const deckElement = doc.getElementById('deck');
      if (minutes) deckElement.setAttribute('data-talk-minutes', String(minutes)); else deckElement.removeAttribute('data-talk-minutes');
    },
    /** A change made in Settings as ONE undo step named `label`; an open theme step (openThemeStep) takes it into its "before", so undoing the colours keeps it. */
    settingsEdit(label, change) {
      this.nextLabel = label;
      try {
        this.edit(change);
      } finally {
        this.nextLabel = null;
      }
      if (this.themeStep) this.themeStep = Object.assign(this.snapshot(), { themeState: this.themeStep.themeState });
    },

