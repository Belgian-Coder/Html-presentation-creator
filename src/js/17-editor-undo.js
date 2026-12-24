//@ Section 17: editor continued: changes, undo and redo (snapshots of the slides, #deck and the data blocks) and drafts (written when the editor is idle).
//@ inside: const editor = { ... } (from 17-editor-core-editor)
//@ uses: stepMessageText, settingsPanel, runSafely, CONFIG, editorCanvas, editorForm, editorDrafts, deck, showToast, draftKey, editorCode, editorInk, UNDO_DECK_ATTRIBUTES, UNDO_BLOCKS, undoBlockText, changedRange, fileFingerprint, machineTranslation, translationReview, typingStartIn, placeTextCaret, textCaretOffset, pinFreshName, editorOutline (from 17-editor-outline-view, 01-config, 18-editor-canvas, 20g-editor-form, 17-editor-storage, 02-state, 03c-interface, 20e-editor-code, 17-editor-ink, 17-editor-core, 17-editor-translate-run, 17-editor-translate-review, 17-editor-keys)
//@ where: editor-only
    /* ---- Changes, undo and redo ---- */
    htmlOf(node) {
      if (node.nodeType === Node.COMMENT_NODE) return '<!--' + node.data + '-->';
      if (node.nodeType !== Node.ELEMENT_NODE) return node.textContent;
      if (!this.changedNodes.has(node) && this.htmlCache.has(node)) return this.htmlCache.get(node);
      const html = node.outerHTML;
      this.htmlCache.set(node, html);
      this.changedNodes.delete(node);
      return html;
    },
    /** The state Undo goes back to: the slides, title, deck attributes, data blocks and the selected slide. */
    snapshot() {
      const deckElement = this.model.getElementById('deck');
      return {
        children: Array.from(this.modelStage().childNodes).map(node => this.htmlOf(node)),
        title: this.model.title,
        titleTranslations: (this.model.querySelector('title') || this.model.createElement('title')).getAttributeNames().map(name => [name, this.model.querySelector('title').getAttribute(name)]),   // (data-tr-<code> of the deck's title)
        lang: this.model.documentElement.getAttribute('lang'),   // the language of the slides
        deckAttributes: UNDO_DECK_ATTRIBUTES.map(name => deckElement.getAttribute(name)),
        blocks: UNDO_BLOCKS.map(([id]) => this.model.getElementById(id) ? undoBlockText(this.model.getElementById(id)) : null),
        selectedName: this.selected ? this.selected.getAttribute('data-name') : null,
        selectedPath: editorCanvas.selectedPath ? editorCanvas.selectedPath.slice() : null,   // the element selected at that moment
        groupPaths: editorTools.group.filter(item => editorCanvas.scene && editorCanvas.scene.contains(item)).map(item => editorCanvas.pathOf(item)),   // the others of a Shift+click selection
        // the theme of this browser (theme gallery): taken back by Undo only for a step that changed it (themeChange)
        themeState: JSON.stringify([storage.read(CONFIG.storageKeys.theme), storage.read(CONFIG.storageKeys.colors), storage.read(CONFIG.storageKeys.themeAuto)]),
      };
    },
    /** Makes the stage's children the snapshot's `children` (HTML texts) by replacing only the run that differs: the slides that did not change
        stay the same elements, so their slide-list pictures and kept HTML stay too (Undo on a big file redraws one slide, not all). */
    restoreStage(children) {
      const stage = this.modelStage(), nodes = Array.from(stage.childNodes);
      const now = nodes.map(node => node.nodeType === Node.ELEMENT_NODE ? node.outerHTML : this.htmlOf(node));   // (read as they are, never from the cache: a change that was not marked is taken back too)
      const { start, endBefore, endAfter } = changedRange(now, children);
      nodes.forEach((node, at) => { if (node.nodeType === Node.ELEMENT_NODE && (at < start || at >= endBefore)) this.htmlCache.set(node, now[at]); });
      nodes.slice(start, endBefore).forEach(node => node.remove());
      if (endAfter > start) {
        const range = this.model.createRange();
        range.selectNodeContents(stage);
        stage.insertBefore(range.createContextualFragment(children.slice(start, endAfter).join('')), nodes[endBefore] || null);
      }
    },
    /** Puts a snapshot back: slides, title, deck attributes, data blocks, theme; then draws everything again. */
    restore(snapshot) {
      machineTranslation.stop(true);   // (round 245: a run of Translate everything holds the slides undo replaces: it stops, what it stored stays as undo left it)
      const reviewIds = editorReview.keptIds();   // (the ids a review copy's comments point at are not an edit: Undo keeps them)
      this.restoreStage(snapshot.children);
      editorReview.putIds(reviewIds);
      this.model.title = snapshot.title;
      const title = this.model.querySelector('title');   // (made by the line above when the file had none)
      title.getAttributeNames().forEach(name => title.removeAttribute(name));
      snapshot.titleTranslations.forEach(([name, value]) => title.setAttribute(name, value));
      if (snapshot.lang) this.model.documentElement.setAttribute('lang', snapshot.lang); else if (snapshot.lang === null) this.model.documentElement.removeAttribute('lang');
      const deckElement = this.model.getElementById('deck');
      UNDO_DECK_ATTRIBUTES.forEach((name, at) => { if (snapshot.deckAttributes[at] === null) deckElement.removeAttribute(name); else deckElement.setAttribute(name, snapshot.deckAttributes[at]); });
      editorReview.putCounter();   // (after the deck's id is back)
      if (this.restoreFresh) this.restoreFresh();
      editorTabLock.rebind();   // (the lock is named after the deck's id: Undo of Start fresh brings the old one back)
      if (snapshot.themeChange && snapshot.themeState) {   // a theme picked in the gallery: the one before (or after) again
        const [theme, colors, auto] = JSON.parse(snapshot.themeState);
        storage.write(CONFIG.storageKeys.theme, theme);
        storage.write(CONFIG.storageKeys.colors, colors);
        storage.write(CONFIG.storageKeys.themeAuto, auto === undefined ? null : auto);   // (Match the system comes back with its two themes)
        colorSettings.choose();   // (a try-out that is still on, such as the tile with the keyboard, ends)
        colorSettings.apply();
        colorSettings.tell();
      }
      UNDO_BLOCKS.forEach(([id, empty, put], at) => {   // (a block made after that step goes back to empty)
        const now = this.model.getElementById(id), want = snapshot.blocks[at] !== null ? snapshot.blocks[at] : now ? empty : null;
        if (want !== null && (!now || undoBlockText(now) !== want)) put(want);   // (a block the step did not change is not written back: the fonts and pictures can be megabytes)
      });
      editorCode.afterRestore();
      editorInk.afterRestore(snapshot);   // (Undo or Redo of Keep drawings: the talk's lines back, or gone again)
      runSafely('translations', () => translationReview.afterRestore());   // (round 247: a run's end line says how many of its texts are in the slides now)
      runSafely('narration', () => { if (editorNarration.box && editorNarration.box.isConnected) editorNarration.afterRestore(); });   // (an open Narration window shows the take undo brought back)
      const scenesNow = this.modelScenes();
      const keepPath = this.selected && this.selected.getAttribute('data-name') === snapshot.selectedName ? (snapshot.selectedPath !== undefined ? snapshot.selectedPath : editorCanvas.selectedPath) : null;
      const tabBefore = this.panelTab;
      this.select(scenesNow.find(scene => scene.getAttribute('data-name') === snapshot.selectedName) || scenesNow[0], true);   // (drawn once at the end of restore, with the element and tab it keeps)
      // undo keeps the element you were working on, and the Animations, Layers, Code or All slides tab when it was open
      // (e.g. after dragging a timeline bar, or changing the talk length in Check my slides)
      if (keepPath) { editorCanvas.selectedPath = keepPath; this.panelTab = 'element'; editorCanvas.groupPathsToRestore = snapshot.groupPaths; }
      else if (snapshot.selectedPath === null) editorCanvas.selectedPath = null;   // (nothing was selected then: after undoing an insert, nothing is)
      if (['animations', 'layers', 'code', 'deck', 'comments'].includes(tabBefore)) this.panelTab = tabBefore;
      this.changed();
      const inRun = Date.now() - (this.historyAt || 0) < CONFIG.editor.historyRunMs;   // (Ctrl+Z or Ctrl+Y held: the steps follow each other)
      this.historyAt = Date.now();
      this.renderAll(undefined, inRun ? CONFIG.editor.keyRedrawMs : true);   // (the slide at once; the list and the panel just after it shows, or once when a run of steps ends)
    },
    /** Remembers the state before a change (for undo). */
    record(ready) {
      runSafely('outline view', () => editorOutline.flush());   // (words waiting in the Outline view are their own step, before this one)
      if (this.oneStep) { if (this.oneStep.recorded) return; this.oneStep.recorded = true; }   // (asOneStep: only the first change records)
      if (this.cleanHtml === undefined && !this.dirty && !this.cleanPrint && this.model) this.cleanHtml = this.serialize();   // (the file as opened, kept before the first edit changes it, even when the opening's slow step has not run yet)
      const snapshot = ready || this.snapshot();   // (`ready`: taken before a change that is already made)
      snapshot.label = this.nextLabel || ui('editor.historyChange');   // what this undo step takes back (the History list, section 20)
      snapshot.themeChange = !!this.nextThemeChange;
      snapshot.where = typeof this.nextWhere === 'string' ? this.nextWhere : this.selected ? ui('editor.historySlide', { number: this.modelScenes().indexOf(this.selected) + 1 }) : '';   // (on which slide; a change on several slides names how many: Replace all)
      snapshot.time = Date.now();
      snapshot.id = this.stepSeq = (this.stepSeq || 0) + 1;   // (the same id on the copy Undo and Redo make of the step: callers find a step by it)
      editorWelcome.endCoach();   // (the first real edit ends the coach marks: they pointed at an empty start)
      this.pushStep(snapshot);
    },
    /** The last undo step names `scene`'s place (a step that added the slide: its number, not the one of the slide before it). */
    stepAt(scene) {
      const step = this.history[this.history.length - 1], index = scene ? this.modelScenes().indexOf(scene) : -1;
      if (step && index >= 0) step.where = ui('editor.historySlide', { number: index + 1 });
    },
    /** A message about the change just made, with an Undo that takes back that one step (never a later one); the next change closes it. */
    undoToast(message, icon) {
      const step = this.history[this.history.length - 1];
      showToast(message, icon || null, { label: ui('toast.undoAction'), run: () => { if (this.history[this.history.length - 1] === step) this.undo(); } });
      this.toastUntilChange = deck.querySelector('.toast.has-action');   // (the next change closes it: pushStep)
    },
    /** A new undo step: the oldest goes past the limit, the redo list is cleared, an open History list (its numbers old now) closes. */
    pushStep(step) {
      if (step.id === undefined) step.id = this.stepSeq = (this.stepSeq || 0) + 1;   // (every step has an id)
      if (editorLayers.historyList && editorLayers.historyList.classList.contains('editor-history')) editorLayers.closeHistory();   // (other lists stay)
      this.history.push(step);
      this.pushedOut = (this.pushedOut || []).slice(-1);   // (what the last two steps pushed out: takeStepBack puts it back)
      if (this.history.length > CONFIG.editor.undoSteps) this.pushedOut.push({ by: step.id, step: this.history.shift() });
      this.future = [];
      if (this.toastUntilChange) { if (this.toastUntilChange.isConnected) fadeOut(this.toastUntilChange); this.toastUntilChange = null; }   // (a message whose button belonged to the step before: Start fresh's Undo)
    },
    /** The last undo step is not one after all (a drag that changed nothing or was stopped, part of a longer step): taken off the list and returned; the oldest step it pushed out comes back. */
    takeStepBack() {
      const step = this.history.pop(), out = (this.pushedOut || []).pop();
      if (step && out && out.by === step.id) this.history.unshift(out.step); else this.pushedOut = [];
      return step;
    },
    /** Runs `work` as ONE undo step named `label` (none: the name of its first change), however many changes it makes (Check my slides: one Fix for a slide). */
    asOneStep(label, work) {
      if (this.oneStep) { work(); return; }   // (inside a longer step already: part of that one)
      this.oneStep = { recorded: false };
      try {
        work();
      } finally {
        const recorded = this.oneStep.recorded;
        this.oneStep = null;
        if (recorded && label && this.history.length) this.history[this.history.length - 1].label = label;
      }
    },
    /** Undo: the last step taken back (and kept for Redo), and said in a message. */
    undo() {
      editorOutline.commit();   // (words typed in the Outline view are a step first: Undo takes them back)
      editorForm.flushPending();   // (and a Form view effect change still waiting)
      const sheet = this.themeStep && settingsPanel.isOpen();   // (round 296: Settings or the Theme and colours sheet open: what changed there is a step now, so this Undo takes it back)
      if (sheet) { this.closeThemeStep(); this.openThemeStep(); }
      this.undoneTypingAt = typingStartIn(document.activeElement);   // (round 247: the typing in this text is what goes back: keepFocusAfterUndo puts the caret where it began)
      if (!this.history.length) return;
      editorCanvas.freshPoint = null;   // (Ctrl+Z in a new empty point: Undo takes it away, no Delete step first)
      editorCanvas.finishTyping();
      editorLayers.closeHistory();
      const step = this.history.pop();
      this.pushedOut = [];
      editorCanvas.lastDuplicate = null;   // (smart duplicate: the next Ctrl+D starts fresh)
      const now = Object.assign(this.snapshot(), { id: step.id, label: step.label, time: step.time, where: step.where, themeChange: step.themeChange, inkAgain: step.inkTaken });   // (inkTaken: the talk's lines Keep drawings took, js 17-editor-ink)
      this.future.push(now);
      this.restore(step);
      if (sheet) { this.openThemeStep(); runSafely('settings after undo', () => settingsPanel.render()); }   // (the sheet shows the theme that came back; changes from here are a new step)
      this.settleSoon();
      showToast(ui('editor.undid', { what: stepMessageText(step, now.children, ui('editor.historyChange')) }), 'undo');   // (what went back, and where)
    },
    /** After Undo or Redo that began while typing on the slide (`place`: { slide, path, offset } of that text, or { form, offset }: a Form view field's key): when the text box was redrawn, the caret goes back into the same text
        (at the same letter, or its end), so the next letters are typed, never taken as keys; with no such text the keyboard goes to the slide area, never the page. */
    keepFocusAfterUndo(place) {
      if (this.undoneTypingAt !== null && this.undoneTypingAt !== undefined) place = Object.assign({}, place, { offset: this.undoneTypingAt });   // (round 247: where the undone typing began, not the end of its words)
      this.undoneTypingAt = null;
      let typed = false, placedIn = null;
      const typing = () => { typed = true; };   // (letters typed after the undo: the caret is theirs, never moved back)
      const keyed = event => { if (!['Shift', 'Control', 'Meta', 'Alt'].includes(event.key)) typed = true; };   // (round 247: an arrow key after the undo moves the caret: the second check leaves it there)
      const moved = () => {   // (the caret moved by the person (a click, the keyboard) in the text it was put in; a redraw that takes that text away is no move)
        const selection = window.getSelection(), at = selection.rangeCount ? selection.anchorNode : null;
        if (placedIn && placedIn.host.isConnected && at && (placedIn.host.contains(at) || document.activeElement === placedIn.host) && placedIn.caret() !== placedIn.offset) typed = true;
      };
      document.addEventListener('input', typing, true);
      document.addEventListener('keydown', keyed, true);
      document.addEventListener('selectionchange', moved);
      setTimeout(() => { document.removeEventListener('input', typing, true); document.removeEventListener('keydown', keyed, true); document.removeEventListener('selectionchange', moved); }, 300);
      const check = () => {
        if (!this.isOpen() || typed) return;
        const active = document.activeElement, canvas = this.element.querySelector('.editor-canvas');
        if (place.form) {   // (round 247: a field of the Form view: the same field of the current card, the caret where the undone typing began)
          const field = this.element.querySelector('.editor-form-card.is-current [data-form-key="' + CSS.escape(place.form) + '"]');
          if (!field || (active && active !== document.body && active !== field && active.isConnected)) return;
          if (active !== field) field.focus({ preventScroll: true });
          editorForm.setCaret(field, [place.offset, place.offset]);
          placedIn = { host: field, offset: (editorForm.caretOf(field) || [0])[0], caret: () => (editorForm.caretOf(field) || [0])[0] };
          return;
        }
        const same = place && this.selected && this.selected.getAttribute('data-name') === place.slide ? editorCanvas.elementAtPath(place.path) : null;
        const text = same && (same.isContentEditable ? same : same.querySelector('[contenteditable="true"]'));
        if (active && active !== document.body && active !== canvas && active !== text && active.isConnected) return;   // (the person went on elsewhere; still in the same text: its caret is placed too)
        if (text) { placeTextCaret(text, place.offset); placedIn = { host: text, offset: textCaretOffset(text), caret: () => textCaretOffset(text) }; }
        else if (active !== canvas) this.focusRegion(0, true);
      };
      requestAnimationFrame(check);
      setTimeout(check, 250);   // (the slide may be drawn again a moment later)
    },
    /** Redo: the last undone step done again, and said in a message. */
    redo() {
      editorOutline.commit();
      editorForm.flushPending();
      this.undoneTypingAt = null;
      if (this.themeStep && settingsPanel.isOpen()) { this.closeThemeStep(); this.openThemeStep(); }   // (round 296: what changed in the open sheet is a step first, as in Undo)
      if (!this.future.length) return;
      editorLayers.closeHistory();
      const step = this.future.pop();
      editorCanvas.lastDuplicate = null;
      const before = Object.assign(this.snapshot(), { id: step.id, label: step.label, time: step.time, where: step.where, themeChange: step.themeChange, inkTaken: step.inkAgain });
      this.history.push(before);
      this.restore(step);
      if (this.themeStep && settingsPanel.isOpen()) { this.openThemeStep(); runSafely('settings after redo', () => settingsPanel.render()); }   // (the open sheet shows the theme that came back)
      this.settleSoon();
      showToast(ui('editor.redid', { what: stepMessageText(step, before.children, ui('editor.historyChange')) }), 'redo');
    },
    /** After Undo or Redo: a moment later the work is compared with the opened file, so the status says "All changes are in the file" at once when it is back to it. */
    settleSoon() {
      clearTimeout(this.settleTimer);
      this.settleTimer = setTimeout(() => { if (this.dirty && this.model && this.element && !this.history.length) this.flushDraft(true); }, 120);   // (only when every step is undone: the work can be back to the opened file; any other state needs no full serialize)
    },
    /** A change: undo step first, then the change, then the screen and the draft. */
    edit(change, options) {
      this.record();
      change();
      this.changed(options && options.node);
      if (!options || options.render !== false) this.renderAll();
    },
    /** A slide got another name: everything that points to it (slideRefs) follows. */
    renameLinks(oldName, name) {
      if (!oldName || oldName === name) return;
      remapSlideRefs([this.model.documentElement], target => target === oldName ? name : target).forEach(ref => this.changedNodes.add(ref.node.closest('section.scene') || ref.node));
      editorRoutes.renameSlide(oldName, name);   // and the talk versions
      renameInRecords(this.model.getElementById('deck'), oldName, name);   // and the kept transcripts and recordings
      if (this.slidePicks && this.slidePicks.delete(oldName)) this.slidePicks.add(name);   // and the picked slides
      const folds = slideChapters.folds();
      if (folds.delete(oldName)) { folds.add(name); slideChapters.remember(); }   // and a folded chapter
      if (this.freshNameSlide && this.freshNameSlide.name === oldName) this.freshNameSlide.name = name;   // (round 306: the slide that names a fresh talk keeps naming it)
    },
    /** Marks a node (and its slide) as changed, keeps a draft, shows "not saved". */
    changed(node) {
      if (node) {
        this.changedNodes.add(node);
        const scene = node.closest && node.closest('section.scene');
        if (scene) this.changedNodes.add(scene);
      }
      this.dirty = true;
      pinFreshName();
      editorNotify('editor-changed');
      this.revision = (this.revision || 0) + 1;   // (which work a draft holds: a save clears only the drafts it covers)
      if (!this.draftPending) this.draftSince = Date.now();
      this.draftPending = true;   // (written after the short wait, or at once when the page is hidden or left)
      this.renderStatus();
      clearTimeout(this.draftTimer);
      // (the wait restarts with every change, but a draft is written at the latest draftForceMs after the first change it holds)
      const wait = Math.min(CONFIG.editor.draftMaxMs, Math.max(CONFIG.editor.draftAfterMs, 4 * (this.draftCostMs || 0)));
      this.draftTimer = setTimeout(() => this.flushDraftWhenIdle(), Math.max(0, Math.min(wait, this.draftSince + CONFIG.editor.draftForceMs - Date.now())));
    },
    /** The draft is written in a free moment of the page (typing, dragging and the redraw come first); a hidden or closing page writes it at once (flushDraft). */
    flushDraftWhenIdle() {
      if (typeof requestIdleCallback !== 'function') { this.flushDraft(); return; }
      cancelIdleCallback(this.draftIdle);
      this.draftIdle = requestIdleCallback(() => {
        this.draftIdle = 0;
        if (this.element && this.element.matches('.is-moving, .is-dragging-handle')) { this.draftTimer = setTimeout(() => this.flushDraftWhenIdle(), CONFIG.editor.draftAfterMs); return; }   // (a drag: the draft waits until it ends)
        this.flushDraft();
      }, { timeout: CONFIG.editor.draftIdleMs });
    },

    /** Writes the draft now (instead of after the short wait). `cleanOnly`: only notice that the work is back to the opened file; a draft that is still needed waits for its own timer. */
    flushDraft(cleanOnly) {
      if (!this.dirty || !this.model) return Promise.resolve();
      if (!cleanOnly) { clearTimeout(this.draftTimer); if (this.draftIdle) { cancelIdleCallback(this.draftIdle); this.draftIdle = 0; } this.draftPending = false; }
      const started = performance.now();
      const html = this.serialize();
      // the file as it was opened: kept whole, or (after a restored draft) only its fingerprint
      if (this.cleanHtml !== undefined && !this.cleanPrint) this.cleanPrint = textFingerprint(this.cleanHtml);
      const backToClean = this.cleanHtml !== undefined ? html === this.cleanHtml : !!this.cleanPrint && textFingerprint(html) === this.cleanPrint;
      if (cleanOnly && !backToClean) return Promise.resolve();
      if (cleanOnly) { clearTimeout(this.draftTimer); if (this.draftIdle) { cancelIdleCallback(this.draftIdle); this.draftIdle = 0; } this.draftPending = false; }
      if (backToClean) {   // nothing really changed (an automatic tidy-up, or undone again): no draft, nothing unsaved
        this.dirty = false;
        this.renderStatus();
        return this.removeOwnDraft();
      }
      this.wroteDraft = true;
      livePages.start();   // (from the first draft on, other pages see that this one is open)
      this.draftWrites = (this.draftWrites || 0) + 1;   // (a write still running: leaving the page now asks first)
      const write = draft => editorDrafts.set(draftKey(), draft), draft = { html: new Blob([html]), at: Date.now(), base: fileFingerprint(), clean: this.cleanPrint, rev: this.revision || 0, theme: this.workTheme(), themeBefore: this.themeAtOpen };
      return this.lastDraftWrite = (this.draftRemoval ? this.draftRemoval.then(() => write(draft)) : write(draft)).then(result => { this.draftWrites--; this.draftCostMs = performance.now() - started; this.draftWritten(result !== undefined); });
    },
    /** The draft a restore could not move (loadModel) goes: the work is in this page's own draft or in the file, or it was discarded. */
    dropRestoredDraft() {
      const key = this.restoredDraftKey;
      this.restoredDraftKey = undefined;
      return key ? editorDrafts.remove(key) : Promise.resolve();
    },
    /** Removes the draft this page wrote (its work is in the file): after a write still running, which would bring the draft back; a newer draft stays. */
    removeOwnDraft() {
      if (this.restoredDraftKey) this.dropRestoredDraft();
      if (!this.wroteDraft) return Promise.resolve();   // (a draft of another version of the file is not this page's to remove)
      this.wroteDraft = false;
      const removal = Promise.resolve(this.lastDraftWrite).then(() => (this.wroteDraft ? undefined : editorDrafts.remove(draftKey()))).then(() => { if (this.draftRemoval === removal) this.draftRemoval = null; });
      return this.draftRemoval = removal;
    },
    /** Every few seconds: when this page has unsaved work and its draft is gone from the browser's storage, it is written again. */
    async keepOwnDraft() {
      if (!this.dirty || !this.model || !this.wroteDraft || this.draftPending || this.draftWrites > 0) return;
      const waiting = !!editorStorage.stalledAt && Date.now() - editorStorage.stalledAt < CONFIG.editor.storageRetryMs;
      if (this.draftFailed) {   // (only a write the database did not answer for is written again by itself; a store that refuses, such as a full one, is said once and tried with the next change)
        if (this.draftStalled && !waiting) this.flushDraft();
        return;
      }
      if (editorStorage.stalledAt) return;
      const kept = await editorDrafts.get(draftKey());
      if (kept === undefined && this.dirty && !this.draftPending && !(this.draftWrites > 0) && !editorStorage.stalledAt) this.flushDraft();
    },
    /** After a draft write: a failure (blocked or full browser storage) shows in the status line and once as a message. */
    draftWritten(ok) {
      const failedBefore = this.draftFailed;
      this.draftFailed = !ok || !!this.savedAhead;   // (kept under the older file, a new tab would not offer it)
      this.draftStalled = !ok && !!editorStorage.stalledAt;
      if (ok) this.draftsOff = false;
      if (ok && this.restoredDraftKey) this.dropRestoredDraft();
      if (!ok && !failedBefore) showToast(ui('editor.draftFailed'));
      this.renderStatus();
      if (draftStrip.element && !draftStrip.element.hidden) draftStrip.show();   // (a write that ends after closing: the note over the slides says what is kept)
      if (ok && !this.draftsPruned) { this.draftsPruned = true; pruneDrafts(); }
    },

