//@ Section 17: saveTransaction, one save of this tab: the file lock, the write and the moment the write is really over.
//@ uses: CONFIG, ui, showToast, editor, textFingerprint, DECK_ID, currentFileName (from 01-config, 04-texts, 03-helpers, 17-editor-core, 02-state)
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
        await writable.write(new Blob([html], { type: 'text/html' }));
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
      const name = 'presentation-save:' + DECK_ID + ':' + currentFileName();
      locks.request(name, { mode: 'exclusive', ifAvailable: true }, lock => lock ? run() : finish({ busy: true })).catch(() => started ? undefined : run()).then(release);   // (refused here: as without locks)
    } else {
      run().then(release);
    }
    const result = await finished;
    if (result.busy) { editor.askSaveConflict(); return; }
    if (result.error) throw result.error;
    return result.value;
  }
