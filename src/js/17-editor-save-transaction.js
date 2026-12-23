//@ Section 17: saveTransaction, one save of this tab: the file lock, the write and the moment the write is really over; after Save's reload: finishSaveAfterReload, restoreEditorPlace, savedPill, offerEarlierDrafts.
//@ uses: isTouchScreen, CONFIG, ui, showToast, editor, textFingerprint, DECK_ID, currentFileName, deck, SESSION_KEYS, whenIdle, storage, editorDrafts, readDrafts, draftKey, isDraft, fileFingerprint, editorCanvas, editorLanguages, editorHeldImports, editorVersions, imageSwaps, editorTalkView, dataBlocks (from 01b-data-blocks, 01-config, 04-texts, 03c-interface, 17-editor-core-editor, 17-editor-core, 02-state, 03-helpers, 17-editor-storage, 18-editor-canvas, 17-editor-languages, 17-editor-shrink, 17-editor-versions, 15-images, 17-editor-routes-view)
//@ where: editor-only
  /** The latest save of this tab (the next one starts when it is released), and the texts that a cancelled write may still have put into a file. */
  const saves = { last: null, maybeLanded: new Set() };

  /** Waits for `promise`; after saveStallMs "Still saving… Cancel" shows. Cancel runs `onCancel`, stops the waiting and fails with `message` (the promise itself goes on). */
  async function waitOrCancel(promise, message, onCancel) {
    let cancel;
    const cancelled = new Promise((resolve, reject) => { cancel = () => { if (onCancel) onCancel(); reject(new Error(message)); }; });
    cancelled.catch(() => {});
    const timer = setTimeout(() => editor.showSaveStalled(cancel), CONFIG.editor.saveStallMs);
    try {
      await Promise.race([promise, cancelled]);
    } finally {
      clearTimeout(timer);
      editor.hideSaveStalled();
    }
  }

  /** Resolves when `ended` has settled, or after saveLockGiveUpMs (close() and abort() may both hang: nothing stays locked for ever). */
  async function overOrGiveUp(ended) {
    let timer;
    const gaveUp = new Promise(resolve => { timer = setTimeout(() => resolve(false), CONFIG.editor.saveLockGiveUpMs); });
    const inTime = await Promise.race([ended.then(() => true), gaveUp]);
    clearTimeout(timer);
    if (!inTime) showToast(ui('editor.saveLockGaveUp'));
  }

  /** One save: `work(save)` runs after the save before is over, while this tab holds the lock of this file (navigator.locks, shared by
      every tab: two tabs cannot both check and then write; without Web Locks it just runs). `save.write(handle, html)` is the only way
      into a file; it resolves only when close() has finished. Cancel (Still saving…) only stops the waiting: the lock and the next save
      wait until the write is over (close() finished or abort() confirmed). `save.revision` is the work as it was when the save began.
      Another tab holding the lock: nothing is written and you choose (askSaveConflict). */
  async function saveTransaction(work, locked) {
    const before = saves.last;
    let release;
    const save = { revision: 0, writes: Promise.resolve(), released: new Promise(resolve => { release = resolve; }) };
    saves.last = save;   // (the place in the line is taken before waiting: a later save waits for this one, so saves are written in the order they were asked)
    if (before) {
      try { await waitOrCancel(before.released, ui('editor.saveStillWriting')); }   // (a cancelled write can still land)
      catch (error) { before.released.then(release); throw error; }   // (this save is cancelled: the line goes on behind the one before)
    }
    save.revision = editor.revision || 0;
    save.write = async (handle, html) => {
      const print = textFingerprint(html);
      let writable = null, cancelled = false;
      const drop = async () => {   // abort(): when the browser confirms it, the file is untouched
        try { await writable.abort(); saves.maybeLanded.delete(print); return true; } catch (error) { return false; }
      };
      const written = (async () => {
        writable = await handle.createWritable();
        if (cancelled) { await drop(); return; }   // (the file opened only after Cancel: nothing is written)
        const blob = new Blob([html], { type: 'text/html' });
        await writable.write(blob);
        await writable.close();
      })();
      const settled = written.then(() => {}, () => {});
      await waitOrCancel(written, ui('editor.saveCancelled'), () => {
        cancelled = true;
        saves.maybeLanded.add(print);   // (it may still land: until the browser says it was dropped, that file text is ours)
        const dropped = writable ? drop() : null;
        save.writes = overOrGiveUp(dropped ? Promise.race([settled, dropped.then(done => done || settled)]) : settled);
      });
    };
    let finish, started = false;
    const finished = new Promise(resolve => { finish = resolve; });   // (the work is over: the editor comes back, even when the lock is held a little longer)
    const run = async () => {
      started = true;
      let outcome;
      try { outcome = { value: await work(save) }; } catch (error) { outcome = { error }; }
      finish(outcome);
      await save.writes;   // (the lock is let go only when a cancelled write is over)
    };
    const locks = locked && typeof navigator !== 'undefined' && navigator.locks;
    if (locks && typeof locks.request === 'function') {
      const name = 'presentation-save:' + editedFile();
      locks.request(name, { mode: 'exclusive', ifAvailable: true }, lock => lock ? run() : finish({ busy: true })).catch(() => started ? undefined : run()).then(release);   // (refused here: as without locks)
    } else {
      run().then(release);
    }
    const result = await finished;
    if (result.busy) { editor.askSaveConflict(); return; }
    if (result.error) throw result.error;
    return result.value;
  }

  /** The deck and the file the work of this tab goes into: the same words as a tab that opened that file itself (a new talk made here has a file of its own). */
  function editedFile() {
    const bound = typeof boundFreshFile === 'function' && boundFreshFile();
    return (bound ? bound.deckId : DECK_ID) + ':' + (bound ? bound.name : currentFileName());
  }

  /** Two tabs editing the same file: the last save would win without a word. While the editor is open this tab holds a Web Lock
      named after the deck and the file; a tab that cannot take it says so, and tells the tab that has it (BroadcastChannel). */
  const editorTabLock = {
    release: null,   // lets the lock go (the editor closes)
    channel: null,
    /** The lock's (and the channel's) name: this deck and this file. */
    name() { return 'presentation-edit:' + editedFile(); },
    /** The work got a file of its own (a new talk's first save): the lock moves to that file's name. */
    rebind() {
      if (this.named === this.name()) return;   // (the same file as before: a later save asks nothing anew)
      if (this.release) this.release();
      if (this.channel) { this.channel.close(); this.channel = null; }   // (also when this tab held no lock: it listens under the new name)
      if (editor.isOpen()) setTimeout(() => { if (editor.isOpen()) this.take(); }, 0);   // (the old lock is let go first; closed meanwhile: none)
    },
    /** The editor opens: take the lock, or warn that another tab edits this file. */
    take() {
      const locks = typeof navigator !== 'undefined' && navigator.locks;
      if (this.release || !locks || typeof locks.request !== 'function') return;
      const name = this.named = this.name();
      try {
        if (!this.channel) this.channel = new BroadcastChannel(name);
        this.channel.onmessage = event => { if (event.data === 'second-editor' && editor.isOpen()) this.warn(); };
      } catch (error) { this.channel = null; }
      const kept = new Promise(resolve => { this.release = () => { this.release = null; resolve(); }; });
      locks.request(name, { mode: 'exclusive', ifAvailable: true }, lock => {
        if (lock) return kept;   // (held until the editor closes)
        this.release = null;
        this.warn();
        if (this.channel) this.channel.postMessage('second-editor');
        return null;
      }).catch(() => { this.release = null; });
    },
    /** The message, with a button that closes this editor. */
    warn() { showToast(ui('editor.otherTabEditing'), null, { label: ui('editor.otherTabClose'), run: () => editor.askToClose() }); },
    /** The editor closes: the lock goes. */
    drop() {
      if (this.release) this.release();
      if (this.channel) { this.channel.close(); this.channel = null; }   // (it may listen under another name next time)
      this.named = null;
    },
  };

  /** A draft of this file from an earlier session is mentioned once: looked for some seconds after the first slide is shown, in free moments,
      and only when the browser holds a draft at all (finding which drafts are this file's means reading the whole file once). Not when the
      editor is already open or opening (its draft question asks it then), and never this page's own draft (typed in the first seconds). */
  function offerEarlierDrafts() {
    setTimeout(() => whenIdle(() => {
      editorDrafts.keys().then(keys => (keys || []).length && whenIdle(() => readDrafts().then(drafts => {
        if (!editor.modelLoading && !deck.classList.contains('is-editing') && drafts.some(found => found.key !== draftKey())) showToast(ui(isTouchScreen() ? 'editor.draftWaitingTouch' : 'editor.draftWaiting'));
      })));
    }, CONFIG.editor.draftOfferIdleMs), CONFIG.editor.draftOfferAfterMs);
  }

  /** After Save and the reload: the element and the panel tab you were on come back. */
  function restoreEditorPlace(reopen) {
    if (Array.isArray(reopen.path) && reopen.path.length && editorCanvas.elementAtPath(reopen.path)) editorCanvas.selectedPath = reopen.path;
    if (typeof reopen.tab === 'string' && reopen.tab) editor.panelTab = reopen.tab;
    editor.renderAll();
  }
  /** The one confirmation of a save that went well: the Saved pill names the file (and a screen reader hears it). */
  function savedPill() {
    editor.savedPulse();
    const pulse = deck.querySelector('.editor-saved-pulse:last-of-type');
    if (!pulse) return;
    const said = ui('editor.saved', { file: currentFileName() });
    pulse.lastChild.textContent = said.replace(/\.$/, '');
    announce(said, true);   // (the pill stays aria-hidden: a status region that is born with its text is often not read)
  }

  /** After Save: this page must be the file that was just written (same save stamp). Then the browser's own
      copies of the settings are cleared (they are in the file now) and so is the draft. Otherwise nothing is
      cleared and a message says where the save went wrong. */
  async function finishSaveAfterReload(reopen) {
    if (!hasEditor()) return;
    if (deck.getAttribute('data-saved-at') !== reopen.savedAt) {
      const record = await editorFiles.get('fileSaved');   // (the save window's pick was another copy: it is forgotten, so the next Save asks again and never writes into it)
      if (record && record.savedAt === reopen.savedAt) { await editorFiles.remove('fileSaved'); await editorFiles.remove('file'); }
      if (reopen.discarded) return;   // (the work was discarded: no editor, nothing to keep)
      // the save went into another copy of this file: the editor opens again on the same slide, where your work is kept
      // as a draft of this page (it asks to bring it back), so nothing seems lost
      editorLanguages.chosen = reopen.language || null;   // (the editor comes back in the language you were working in)
      Object.assign(editorTalkView, { active: reopen.version || '', hide: !!reopen.versionHide });   // (round 304: and in the talk version)
      await editor.open(reopen.slide);
      restoreEditorPlace(reopen);
      showToast([ui('editor.savedOtherFile'), editorHeldImports.afterReload(false)].filter(Boolean).join(' '));
      return;
    }
    try { sessionStorage.setItem(SESSION_KEYS.fileBound, reopen.savedAt); } catch (e) { /* no session storage */ }   // this tab's Save now knows its file (editor.handleBound)
    [CONFIG.storageKeys.estimates, CONFIG.storageKeys.talkMinutes, CONFIG.storageKeys.slideTexts, CONFIG.storageKeys.interfaceTexts, CONFIG.storageKeys.colors,
      CONFIG.storageKeys.theme, CONFIG.storageKeys.spotlight].forEach(key => storage.write(key, null));
    talkRoutes.list.forEach(route => storage.write(timePlan.routeKey(route.id), null));   // (the versions' own times too)
    if (reopen.draftDeck && reopen.draftDeck !== DECK_ID) try {   // (Start fresh gave the deck a new id: the same note under the old one would open the editor in the old file)
      [SESSION_KEYS.reopenEditor, SESSION_KEYS.heldImports].forEach(key => sessionStorage.removeItem(key.replace(DECK_ID, reopen.draftDeck)));
    } catch (e) { /* no session storage */ }
    if (reopen.draftKey && !(reopen.draftDeck && reopen.draftDeck !== DECK_ID)) noteDraftLineage(reopen.draftKey.slice('draft-'.length).split('~')[0], fileFingerprint());   // (drafts other tabs kept of the file before this save)
    const keepSaved = async page => {   // (also after Discard: the file is saved, so its picture swaps are in it and Earlier versions keeps it)
      if (!dataBlocks.keptFor(page).has('deckAssets')) await imageSwaps.clearStore();   // (an unreadable ASSETS block got no swap: they stay in this browser)
      editorVersions.keepLater(() => editorVersions.keep('<!doctype html>' + originalHtml(), 'save', reopen.savedAt, reopen.parent));   // (not before the reload: compressing a big file made Save wait)
    };
    if (reopen.discarded) { await keepSaved(document); return; }
    editorLanguages.chosen = reopen.language || null;
    Object.assign(editorTalkView, { active: reopen.version || '', hide: !!reopen.versionHide });   // (round 304: the talk version you worked in)
    if (reopen.draftKey) {   // the draft of the page before the save (another fingerprint)
      // it is removed when the save holds all of it; work it has beyond the save is kept as a draft of the saved file, under a key of its own and before the editor opens: offered then, and this page's next draft never writes over it
      const drafts = reopen.draftDeck && reopen.draftDeck !== DECK_ID ? editorStore('drafts', reopen.draftDeck) : editorDrafts;   // (Start fresh gave the deck a new id: the draft is kept under the old one)
      const left = await drafts.get(reopen.draftKey);
      const newer = !!left && isDraft(left) && Number.isFinite(left.rev) && Number.isFinite(reopen.savedRevision) && left.rev > reopen.savedRevision;
      const key = 'draft-' + fileFingerprint() + '~saved-' + Date.now(), kept = newer && Object.assign({}, left, { base: fileFingerprint(), clean: undefined });
      if (newer) {   // (the newer work goes where it is offered; after Start fresh it moves from the old id's store to this page's)
        const stored = drafts === editorDrafts ? await drafts.move(reopen.draftKey, key, kept) : await editorDrafts.set(key, kept);
        if (stored === undefined) {   // (this browser cannot keep it there: the newer work goes to the Downloads folder, the old draft stays)
          downloadFile(saveFileName(), await draftText(left), 'text/html');
          showToast(ui('editor.newestDownloaded'));
        }
        else if (drafts !== editorDrafts) await drafts.remove(reopen.draftKey);
      }
      else if (left) await drafts.remove(reopen.draftKey);   // (a failed read removes nothing)
    }
    editor.afterSaveReload = true;
    try { await editor.open(reopen.slide); } finally { editor.afterSaveReload = false; }   // (first: the page is hidden until the editor is up)
    restoreEditorPlace(reopen);
    await keepSaved(editor.model);
    savedPill();
    const held = editorHeldImports.afterReload(true);   // (a file chosen while it saved goes in now: only that needs a message)
    const auto = colorSettings.auto() ? ui('editor.savedAutoTheme', { theme: colorSettings.activeThemeName() }) : '';   // (the file keeps one theme: the one the device's mode shows; Match the system stays in this browser)
    if (reopen.said || held || auto) showToast([reopen.said, held, auto].filter(Boolean).join(' '));   // (said: a copy was picked over this file, putBackOpenFile)
  }
