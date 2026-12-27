//@ Section 17: editorVersions (File > Earlier versions: keep, pin, restore, download).
//@ uses: currentFileStem, editor, stage, showToast, deck, scenes, idbRun, runSafely, editorCanvas, formatDay, fileFingerprintSoon, pauseTask, boundFreshFile, DECK_ID (from 17-editor-core-editor, 17-editor-core, 02-state, 03c-interface, 03-helpers, 18-editor-canvas, 03-helpers-data)
//@ where: editor-only
  /* ---- Earlier versions: every Save also keeps a copy of the saved file in this browser (IndexedDB, per deck id) ----
     The last 15 saves, plus one copy of the file as it was when the editor first opened in this browser session
     (kept in sessionStorage: a Save reloads the page, and the first copy must survive that). Copies are gzip-compressed
     where the browser can (CompressionStream). File > Earlier versions lists them; Restore loads one into the editor
     as an unsaved change (one undo step: the same snapshot mechanism as Undo, so the file's deck id, the draft and the
     browser settings stay as they are); Download saves one as a separate .html file. Nothing here may stop a Save:
     every failure is swallowed. */
  const PACK_PART = 1 << 19;   // (characters a part: about 512 kB, some milliseconds to encode and compress)
  /** Where a part of `text` from `at` of at most `size` characters ends: never between the two halves of a character outside the BMP (an emoji). */
  function textPartEnd(text, at, size) {
    const end = Math.min(text.length, at + size), last = text.charCodeAt(end - 1);
    return end < text.length && last >= 0xD800 && last <= 0xDBFF ? end - 1 : end;
  }
  const editorVersions = {
    keepSaves: 15,
    /** Opens (or makes) the versions database: a small "meta" store (time, slides, title) and a "data" store (the bytes). */
    openDatabase(owner) {
      let timer, late = false;
      const giveUp = new Promise((resolve, reject) => { timer = setTimeout(() => { late = true; reject(new Error('no answer')); }, CONFIG.editor.storageWaitMs); });   // (a database that never answers)
      const bound = typeof boundFreshFile === 'function' && boundFreshFile(), deckNow = !bound && typeof editor === 'object' && editor.downloadedDeck && editor.model ? editor.model.getElementById('deck').getAttribute('data-deck-id') : null;
      const talk = bound ? bound.deckId : deckNow && deckNow === editor.downloadedDeck ? deckNow : '';   // (a new talk with a file of its own, or downloaded, has its own history)
      const opening = openIdb('deck-versions', 1, { meta: { keyPath: 'id' }, data: undefined }, owner || talk.replace(/[^\w-]/g, '') || undefined);
      opening.then(database => { if (late) database.close(); }, () => {});   // (it answered after all: not left open)
      return Promise.race([opening, giveUp]).finally(() => clearTimeout(timer));
    },
    /** The text as bytes: gzip when the browser has CompressionStream, else plain. The text goes in by parts of PACK_PART
        characters, one task each (a big file compressed at once kept the page from answering for a third of a second). */
    async pack(html) {
      if (typeof CompressionStream === 'function') {
        try {
          const gzip = new CompressionStream('gzip'), writer = gzip.writable.getWriter(), encoder = new TextEncoder();
          const bytes = new Response(gzip.readable).arrayBuffer();
          for (let at = 0; at < html.length;) {
            const end = textPartEnd(html, at, PACK_PART);
            await writer.write(encoder.encode(html.slice(at, end)));
            at = end;
            await pauseTask();
          }
          await writer.close();
          return { gzip: true, bytes: await bytes };
        } catch (error) { /* plain below */ }
      }
      return { gzip: false, bytes: await new Blob([html]).arrayBuffer() };
    },
    /** The text of a kept version, from its meta record and bytes. */
    async unpack(meta, bytes) {
      const blob = new Blob([bytes]);
      if (!meta.gzip) return blob.text();
      return gunzipText(blob);
    },
    /** Keeps `html` (the file as saved, with its stamp `savedAt`, or as opened) as a version. Never throws; true when it is kept. */
    async keepNow(html, kind, savedAt, parent = fileLineage(), as = null) {
      let database = null;
      try {
        database = await this.openDatabase(kind === 'opened' ? DECK_ID : as && as.deck);
        const packed = await this.pack(html);
        const written = new DOMParser().parseFromString(html, 'text/html');   // (the slides of the text that is kept, not of the work as it is by now)
        const scenes = Array.from(written.querySelectorAll('#stage > section.scene'));
        const now = Date.now();
        // its place in the file's line of saves (ofThisFile): a save is the file it wrote (its stamp), made from this one
        const line = kind === 'save' && savedAt ? { self: savedAt, parent } : { self: fileLineage(), parent: null };
        const meta = { id: kind === 'opened' ? 'opened:' + line.self : now, kind, at: now, self: line.self, parent: line.parent, file: as ? as.file : currentFileName(), slides: scenes.length, title: scenes[0] ? (scenes[0].getAttribute('data-title') || scenes[0].getAttribute('data-name') || '') : '', gzip: packed.gzip,
          marks: scenes.map(scene => [scene.getAttribute('data-name') || '', scene.getAttribute('data-title') || '', this.hashOf(scene.outerHTML)]) };   // (what changed since the version before: changeText)
        if (kind === 'opened') meta.print = this.hashOf(html);
        const write = drop => idbRun(database, ['meta', 'data'], 'readwrite', (metaStore, dataStore) => {
          const request = metaStore.getAll();
          request.onsuccess = () => {
            const current = new Map(request.result.map(old => [old.id, old]));
            if (kind === 'opened') {   // (check the pin in the transaction that would replace the bytes)
              const same = request.result.filter(old => old.kind === 'opened' && old.self === line.self);
              if (same.some(old => old.pin && old.print === meta.print)) return;
              const reusable = same.find(old => !old.pin);
              meta.id = reusable ? reusable.id : 'opened:' + line.self;
              while (!reusable && current.has(meta.id)) meta.id += ':' + now;
            } else while (current.has(meta.id)) meta.id++;   // (two tabs saved in the same millisecond)
            this.forgetUnpinned(drop, current, metaStore, dataStore);
            dataStore.put(packed.bytes, meta.id);
            metaStore.put(meta);
          };
        });
        await this.writeWithRoom(database, meta, packed.bytes.byteLength, write);
        await this.dropOldest(database).catch(() => {});   // keeps only the newest fifteen saves
        return true;
      } catch (error) {
        if (kind === 'save') this.tellNotKept();
        return false;
      } finally {
        if (database) database.close();
      }
    },
    /** keepNow, remembered while it runs: a save waits for it before the page reloads (idle). */
    keep(...copy) { this.leaving = copy[1] === 'opened' && !!editor.reloading; return (this.running = this.keepNow(...copy)); },
    /** Waits 4 s at most for a copy: the page reloads next. While older copies are out for the new one (writeWithRoom) it waits
        to the end, and after the wait none goes out: a reload between the two would lose them. */
    waitFor(copy) {
      let timer;
      const gaveUp = new Promise(resolve => { timer = setTimeout(resolve, 4000); }).then(() => { this.leaving = true; return this.swapping; });
      return Promise.race([copy, gaveUp]).finally(() => clearTimeout(timer));
    },
    /** Writes a copy in a free moment (`copy` calls keep). A save that comes first writes it then (idle): its reload would drop it. */
    keepLater(copy) {
      const run = () => { if (this.due !== run) return; this.due = null; copy(); };
      this.due = run;
      whenIdle(run, 10000);
    },
    /** Waits until no copy is being written or waiting to be (waitFor). */
    idle() {
      if (this.due) this.due();
      return this.waitFor(this.running);
    },
    /** How many bytes must go before `size` new ones fit: as many, or more when the browser holds more than it may. */
    async needFor(size) {
      try { const { usage, quota } = await navigator.storage.estimate(); return Math.max(size, usage + size - quota || 0); } catch (error) { return size; }
    },
    /** True when the browser says that `size` bytes fit once `freed` bytes are gone (not known: false). */
    async roomAfter(freed, size) {
      try { const { usage, quota } = await navigator.storage.estimate(); return usage - freed + size <= quota; } catch (error) { return false; }
    },
    /** Writes the new copy. Full storage only: as many unpinned copies go, oldest first, as the new one needs. First in the transaction that
        writes it (it fails: nothing is lost); Chrome counts the room only once they are gone (measured, round 16), so then apart, and they are
        put back when the new one still does not fit. The newest save goes only in the same transaction. An opened copy never costs a save. */
    async writeWithRoom(database, meta, size, write) {
      const full = error => !!error && error.name === 'QuotaExceededError', run = (mode, work) => idbRun(database, ['meta', 'data'], mode, work);
      const fits = async drop => { try { await write(drop); return true; } catch (error) { if (!full(error)) throw error; return false; } };
      if (await fits([])) return;
      const all = await run('readonly', metaStore => metaStore.getAll());
      const unpinned = kind => (all || []).filter(old => old.kind === kind && !old.pin && old.id !== meta.id).sort((a, b) => a.at - b.at);
      const saves = meta.kind === 'save' ? unpinned('save') : [], newest = saves.pop(), out = [], need = await this.needFor(size);
      let freed = 0;
      for (const old of saves.concat(unpinned('opened'))) {
        if (freed >= need) break;
        const bytes = await run('readonly', (metaStore, dataStore) => dataStore.get(old.id));
        out.push([old, bytes]);
        freed += (bytes && bytes.byteLength) || 0;
      }
      const older = out.map(([old]) => old);
      if (freed >= need) {
        if (await fits(older)) return;
        if (!(await this.roomAfter(freed, size)) || this.leaving) throw new Error('full');   // (a disk filled by something else: nothing goes for nothing)
        let kept = false, swapped;
        const removed = new Set();
        this.swapping = new Promise(resolve => { swapped = resolve; });
        try {
          await run('readwrite', (metaStore, dataStore) => {
            const request = metaStore.getAll();
            request.onsuccess = () => {
              const current = new Map(request.result.map(old => [old.id, old]));
              this.forgetUnpinned(older, current, metaStore, dataStore, removed);
            };
          });
          try { kept = await fits([]); } finally {
            if (!kept) for (const [old, bytes] of out.slice().reverse()) {
              if (!removed.has(old.id)) continue;
              await run('readwrite', (metaStore, dataStore) => {
                const held = metaStore.get(old.id);
                held.onsuccess = () => {
                  if (held.result && held.result.kind !== 'gone') return;   // (another tab filled this place)
                  metaStore.put(old);
                  dataStore.put(bytes, old.id);
                };
              }).catch(() => {});
            }
          }
        } finally { this.swapping = null; swapped(); }
        if (kept) return;
      }
      if (!newest || (need > size && freed < need) || !(await fits(older.concat(newest)))) throw new Error('full');
    },
    /** A save that could not be added to Earlier versions is said once in this tab. */
    tellNotKept() {
      const flag = DECK_ID + '-deck.versionsNotKept';
      try { if (sessionStorage.getItem(flag)) return; sessionStorage.setItem(flag, '1'); } catch (error) { if (this.told) return; }
      this.told = true;
      showToast(ui('versions.notKept'));
    },
    /** Removes one copy. A save leaves a small mark of its place in the line ('gone': no text), so a kept version further back still belongs to it. */
    forget(meta, metaStore, dataStore) {
      if (meta.kind === 'save' && meta.self) metaStore.put({ id: meta.id, kind: 'gone', at: meta.at, self: meta.self, parent: meta.parent }); else metaStore.delete(meta.id);
      dataStore.delete(meta.id);
    },
    /** Only evict candidates still unpinned and unchanged in this write transaction. */
    forgetUnpinned(candidates, current, metaStore, dataStore, removed) {
      candidates.forEach(old => {
        const held = current.get(old.id);
        if (!held || held.pin || held.kind !== old.kind || held.at !== old.at || held.self !== old.self || held.print !== old.print) return;
        this.forget(held, metaStore, dataStore);
        if (removed) removed.add(old.id);
      });
    },
    /** A short fingerprint of a text (FNV-1a), to see which slides changed between two versions. */
    hashOf(text) {
      let hash = 2166136261;
      for (let index = 0; index < text.length; index++) { hash ^= text.charCodeAt(index); hash = Math.imul(hash, 16777619); }
      return (hash >>> 0).toString(36);
    },
    /** What changed from the version before (older) to this one: "+2 slides · edited Agenda, Roadmap"; '' when it
        cannot be told (a version kept before these marks). */
    changeText(meta, before) {
      if (!meta.marks || !before || !before.marks) return '';
      const old = new Map(before.marks.map(([name, , hash]) => [name, hash])), now = new Set(meta.marks.map(([name]) => name));
      const added = meta.marks.filter(([name]) => !old.has(name)).length, removed = before.marks.filter(([name]) => !now.has(name)).length;
      const edited = meta.marks.filter(([name, , hash]) => old.has(name) && old.get(name) !== hash);
      const parts = [];
      if (added) parts.push(ui(added === 1 ? 'editor.versionsAdded' : 'editor.versionsAddedMany', { count: added }));
      if (removed) parts.push(ui(removed === 1 ? 'editor.versionsRemoved' : 'editor.versionsRemovedMany', { count: removed }));
      if (edited.length) {
        const names = edited.slice(0, 2).map(([name, title]) => title || name).join(', ') + (edited.length > 2 ? ', …' : '');
        parts.push(ui(edited.length === 1 ? 'editor.versionsEdited' : 'editor.versionsEditedMany', { count: edited.length, slides: names }));
      }
      if (!parts.length && meta.marks.map(mark => mark[0]).join() !== before.marks.map(mark => mark[0]).join()) parts.push(ui('editor.versionsMoved'));
      return parts.length ? parts.join(' · ') : ui('editor.versionsSame');
    },
    /** Removes the oldest saves so that at most keepSaves stay. */
    async dropOldest(database) {
      await idbRun(database, ['meta', 'data'], 'readwrite', (metaStore, dataStore) => {
        const request = metaStore.getAll();
        request.onsuccess = () => {
          const unpinned = request.result.filter(meta => !meta.pin).sort((a, b) => a.at - b.at);
          const surplus = (kind, limit) => unpinned.filter(meta => meta.kind === kind).slice(0, -limit);
          surplus('save', this.keepSaves).concat(surplus('opened', 5)).forEach(meta => this.forget(meta, metaStore, dataStore));
        };
      });
    },
    /** After a Save: keeps the saved file, but gives up after a few seconds (the page reloads right after). */
    keepSaved(html, savedAt, as) {
      return this.waitFor(this.keep(html, 'save', savedAt, as ? as.parent : undefined, as));
    },
    /** The stamps of this file's line: the file itself and every save that led to it (each names the file it was made from;
        a save that was dropped left a mark of its place, so a kept version further back is still found). */
    lineOf(entries) {
      const bySelf = new Map(entries.filter(meta => (meta.kind === 'save' || meta.kind === 'gone') && meta.self).map(meta => [meta.self, meta]));
      const line = new Set();
      const bound = typeof boundFreshFile === 'function' && boundFreshFile();
      for (let at = bound ? bound.record.savedAt : fileLineage(); at && !line.has(at); at = bySelf.has(at) ? bySelf.get(at).parent : null) line.add(at);
      return line;
    },
    /** The versions in this file's line: the saves that led to it and the copies kept when one of those was opened, the kept
        ones among them too. Another copy of the file with the same deck id has its own line from where they parted; versions
        kept before lines existed show for every copy. */
    ofThisFile(entries) {
      const line = this.lineOf(entries);
      return entries.filter(meta => meta.kind !== 'gone' && (!meta.self || line.has(meta.self) || line.has(meta.parent)));
    },
    /** The kept versions of other copies (not in this file's line): shown apart, with where they come from, never lost from view. */
    otherCopyPins(entries) {
      const line = this.lineOf(entries);
      return entries.filter(meta => meta.pin && meta.kind !== 'gone' && meta.self && !line.has(meta.self) && !line.has(meta.parent));   // (one made from a save of this line is in ofThisFile)
    },
    /** The first time the editor opens in this browser session: keeps the file as it is then ("When you opened it"). */
    keepWhenOpened(html) {
      const flag = DECK_ID + '-deck.versionsOpened';
      try {
        if (sessionStorage.getItem(flag)) return;
        sessionStorage.setItem(flag, '1');
      } catch (error) { /* no session storage: kept once per page load */ }
      whenIdle(() => fileFingerprintSoon().then(() => this.keep(html, 'opened')));   // (after the editor has appeared, in a free moment, in short tasks: fingerprinting and packing the file take a while)
    },
    /** "Today 14:32", "Yesterday 09:05", or "2026-11-20 16:40". */
    timeLabel(at) {
      const date = new Date(at), today = new Date();
      const day = value => value.getFullYear() * 10000 + value.getMonth() * 100 + value.getDate();
      const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
      const dayText = day(date) === day(today) ? ui('editor.versionsToday') : day(date) === day(yesterday) ? ui('editor.versionsYesterday') : formatDay(date);
      return dayText + ' ' + formatClockTime(date);
    },
    /** The file name of a downloaded version: "Presentation-2026-11-27-1432.html". */
    downloadName(at) {
      const date = new Date(at), pad = number => String(number).padStart(2, '0');
      return currentFileStem() + '-' + formatDay(date) + '-' + pad(date.getHours()) + pad(date.getMinutes()) + '.html';
    },
    /** The text of one kept version, or null. */
    async load(meta) {
      let database = null;
      try {
        database = await this.openDatabase();
        const bytes = await idbRun(database, ['meta', 'data'], 'readonly', (metaStore, dataStore) => dataStore.get(meta.id));
        return bytes ? await this.unpack(meta, bytes) : null;
      } catch (error) {
        return null;
      } finally {
        if (database) database.close();
      }
    },
    /** File > Earlier versions…: the window with the kept versions, newest first. */
    async open() {
      let entries = null;
      try {
        const database = await this.openDatabase();
        try { entries = await idbRun(database, ['meta', 'data'], 'readonly', metaStore => metaStore.getAll()); } finally { database.close(); }
      } catch (error) { /* a private window, or blocked site data */ }
      if (!entries) { showToast(ui('editor.versionsNone')); return; }
      const others = this.otherCopyPins(entries).sort((a, b) => b.at - a.at);   // (kept ones of another copy with the same deck id: apart, below)
      entries = this.ofThisFile(entries);   // (not those of another copy with the same deck id)
      entries.sort((a, b) => b.at - a.at);
      const changes = new Map(entries.map((meta, number) => [meta, this.changeText(meta, entries[number + 1])]));   // (each compared with the next older version)
      const oldest = entries[entries.length - 1];
      entries = entries.filter(meta => meta.pin).concat(entries.filter(meta => !meta.pin));   // the kept versions on top
      const dialog = editor.openDialog(ui('editor.versionsTitle'), { close: true, icon: 'history' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('div');
      note.className = 'editor-versions-note';
      const any = entries.length || others.length;
      note.innerHTML = any ? uiIcon('history') + '<p>' + escapeHtml(ui('editor.versionsNote') + ' ' + ui('versions.keepHint')) + '</p>' : emptyState('history', 'editor.versionsEmptyTitle', 'editor.versionsEmpty');
      grid.appendChild(note);
      const list = document.createElement('div');
      list.className = 'editor-versions';
      grid.appendChild(list);
      const addRow = (meta, origin) => list.appendChild(this.versionRow(meta, changes.get(meta), meta === oldest, origin));
      entries.forEach(meta => addRow(meta, false));
      if (others.length) {
        const heading = document.createElement('h4');
        heading.textContent = ui('versions.otherCopies');
        heading.style.gridColumn = '1 / -1';
        const hint = document.createElement('p');
        hint.className = 'editor-note';
        hint.textContent = ui('versions.otherCopiesNote');
        list.append(heading, hint);
        others.forEach(meta => addRow(meta, true));
      }
      this.fillThumbnails(list, entries.concat(others));
    },
    /** One row of the versions window: picture box, time, slides, what changed, Restore and Download (and, for a kept version of another copy, where it comes from). */
    versionRow(meta, change, isOldest, origin) {
      const row = document.createElement('div');
      row.className = 'editor-version';
      row.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><div class="editor-version-text"><b></b><span></span></div>' +
        '<button data-version="restore"></button><button data-version="download"></button>';
      row.querySelector('b').textContent = this.timeLabel(meta.at) + ' · ' + (meta.slides === 1 ? ui('editor.versionsSlide') : ui('editor.versionsSlides', { count: meta.slides }));
      row.querySelector('.editor-version-text span').textContent = [meta.kind === 'opened' ? ui('editor.versionsOpened') : '', change || (isOldest && meta.kind !== 'opened' ? ui('editor.versionsOldest') : '') || (meta.kind === 'opened' ? '' : meta.title || '')].filter(Boolean).join(' · ');
      row.querySelector('[data-version="restore"]').innerHTML = uiIcon('rotateCcw') + escapeHtml(ui('editor.versionsRestore'));
      row.querySelector('[data-version="download"]').innerHTML = uiIcon('download') + escapeHtml(ui('editor.versionsDownload'));
      row.querySelector('[data-version="restore"]').addEventListener('click', () => this.restore(meta, row));
      row.querySelector('[data-version="download"]').addEventListener('click', () => this.download(meta));
      if (origin) {   // a kept version of another copy: where it comes from
        const from = document.createElement('span');
        from.className = 'editor-version-note';
        from.textContent = ui('versions.otherCopyOrigin', { file: meta.file || ui('versions.otherCopyUnknown'), time: this.timeLabel(meta.at) });
        row.querySelector('.editor-version-text').appendChild(from);
      }
      this.dressPin(row, meta);
      return row;
    },
    /* ---- Keep this version: a version pinned with a short name and a note (meta.pin = { name, note, at }) stays for good:
       the rotation of the last 15 saves leaves it alone (dropOldest), it shows on top, and Rename or Unpin change it ---- */
    /** "Client approved (Today 14:32)" for a kept version, else its time. */
    labelOf(meta) { return meta.pin ? meta.pin.name + ' (' + this.timeLabel(meta.at) + ')' : this.timeLabel(meta.at); },
    /** A row's keep part: Keep this version; or, kept, its name, note, Rename and Unpin. */
    dressPin(row, meta) {
      const text = row.querySelector('.editor-version-text');
      const button = (kind, icon, label, tooltip) => {
        const element = document.createElement('button');
        element.dataset.version = kind;
        element.innerHTML = uiIcon(icon) + escapeHtml(ui(label));
        if (tooltip) element.title = ui(tooltip);
        row.querySelector('[data-version="restore"]').before(element);
        return element;
      };
      if (!meta.pin) {
        button('pin', 'bookmark', 'versions.pin', 'versions.pinTooltip').addEventListener('click', () => this.askPin(row, meta));
        return;
      }
      row.classList.add('is-pinned');
      const title = document.createElement('b');
      const badge = document.createElement('span');
      badge.className = 'editor-version-badge';
      badge.textContent = ui('versions.pinned');
      title.append(badge, document.createTextNode(meta.pin.name));
      text.prepend(title);
      if (meta.pin.note) {
        const note = document.createElement('span');
        note.className = 'editor-version-note';
        note.textContent = meta.pin.note;
        text.appendChild(note);
      }
      button('pin', 'pen', 'versions.rename').addEventListener('click', () => this.askPin(row, meta));
      button('unpin', 'close', 'versions.unpin', 'versions.unpinTooltip').addEventListener('click', () => this.setPin(meta, null));
    },
    /** The small form of Keep this version (and Rename): a name and a note; Enter or Keep keeps it, Esc or Cancel not. */
    askPin(row, meta) {
      const old = row.querySelector('.editor-version-pin-form');
      if (old) old.remove();
      const form = document.createElement('div');
      form.className = 'editor-version-pin-form';
      form.innerHTML = '<input data-pin="name" maxlength="60"><input data-pin="note" maxlength="200"><button data-pin="save"></button><button data-pin="cancel"></button>';
      const name = form.querySelector('[data-pin="name"]'), note = form.querySelector('[data-pin="note"]');
      name.placeholder = ui('versions.pinName');
      name.setAttribute('aria-label', ui('versions.pinName'));
      note.placeholder = ui('versions.pinNote');
      note.setAttribute('aria-label', ui('versions.pinNote'));
      name.value = meta.pin ? meta.pin.name : '';
      note.value = meta.pin ? meta.pin.note || '' : '';
      form.querySelector('[data-pin="save"]').textContent = ui('versions.pinSave');
      form.querySelector('[data-pin="cancel"]').textContent = ui('versions.pinCancel');
      const finish = keep => {
        if (!keep) { form.remove(); return; }
        this.setPin(meta, { name: name.value.trim().slice(0, 60) || ui('versions.pinDefault'), note: note.value.trim().slice(0, 200), at: meta.pin ? meta.pin.at : Date.now() });
      };
      form.querySelector('[data-pin="save"]').addEventListener('click', () => finish(true));
      form.querySelector('[data-pin="cancel"]').addEventListener('click', () => finish(false));
      form.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();   // (Esc closes the form, not the window)
        finish(event.key === 'Enter');
      });
      row.appendChild(form);
      name.focus();
      name.select();
    },
    /** Keeps a version under `pin` ({ name, note, at }), or no longer (null); the list is drawn again. */
    async setPin(meta, pin) {
      let database = null, ok = false, gone = false;
      try {
        database = await this.openDatabase();
        await idbRun(database, ['meta', 'data'], 'readwrite', (metaStore, dataStore) => {
          const held = metaStore.get(meta.id), bytes = dataStore.getKey(meta.id);
          bytes.onsuccess = () => {   // (requests answer in order: held is read by now)
            const now = held.result;
            if (!now || now.kind === 'gone' || bytes.result === undefined) { gone = true; return; }   // (newer saves pushed it out meanwhile: not written back)
            if (pin) now.pin = pin; else delete now.pin;
            metaStore.put(now);
          };
        });
        ok = !gone;
      } catch (error) { /* a private window, or full storage: said below */ } finally {
        if (database) database.close();
      }
      if (gone) { showToast(ui('versions.pinGone')); await this.open(); return; }
      if (!ok) { showToast(ui('versions.pinFailed')); return; }
      showToast(ui(pin ? 'versions.pinDone' : meta.kind === 'opened' ? 'versions.unpinDoneOpened' : 'versions.unpinDone', { name: (pin || meta.pin).name }));   // (a copy kept when a file was opened goes by another count)
      await this.open();   // (the kept ones on top)
    },
    /** The first slide of each version as a still picture, one after the other (each file is read and parsed in turn). */
    async fillThumbnails(list, entries) {
      const rows = Array.from(list.querySelectorAll('.editor-version'));   // (a heading between the groups is no row)
      scaleThumbnails(list);   // (each picture is scaled to its box as the box changes size)
      const cache = this.thumbCache || (this.thumbCache = new Map());   // (a kept version never changes: its picture is made once, and copied at every later opening; each parse of a big file took 50 ms)
      for (let index = 0; index < entries.length; index++) {
        const box = rows[index].querySelector('.editor-thumb'), stage = box.querySelector('.editor-thumb-stage'), key = entries[index].id + '@' + entries[index].at, made = cache.get(key);   // (an "opened" copy keeps its id and is written again, with a new time)
        if (made) {
          stage.appendChild(made.picture.cloneNode(true));
          this.paintTheme(box, made.theme);
          fitHeroTitles(stage);   // (a cover title fits its slide as in the slide list: not cut at the right)
          continue;
        }
        const html = await this.load(entries[index]);
        if (!list.isConnected) return;   // the window was closed or opened again
        runSafely('version picture', () => {
          const other = html && new DOMParser().parseFromString(html, 'text/html');   // (an inert document)
          const scene = other && other.querySelector('#stage > section.scene');
          if (!scene) return;
          const picture = editorCanvas.stillCopyOf(scene, readAssetsOf(other)), theme = this.themeOf(other);
          stage.appendChild(picture);
          this.paintTheme(box, theme);   // (in that version's own theme)
          fitHeroTitles(stage);
          if (cache.size >= 40) cache.delete(cache.keys().next().value);
          cache.set(key, { picture: picture.cloneNode(true), theme });
        });
      }
    },
    /** Download: the version as a separate .html file. */
    async download(meta) {
      const html = await this.load(meta);
      if (html === null) { showToast(ui('editor.versionsUnreadable')); return; }
      const name = this.downloadName(meta.at);
      downloadFile(name, this.separateCopy(html), 'text/html');
      showToast(ui('editor.versionsDownloaded', { file: name }));
    },
    /** A version as a separate file: a deck id of its own, so its settings, drafts and versions stay apart from this one's. */
    separateCopy(html) {
      return runSafely('version copy', () => {
        const other = new DOMParser().parseFromString(html, 'text/html');
        if (!other.getElementById('deck')) return html;
        giveNewDeckId(other);
        return serializeDocument(other);
      }, html);
    },
    /** A file's active theme as the tokens it puts on the page (colours, fonts, look), each checked; the CSS's own for the rest. */
    themeOf(documentNode) {
      const data = dataBlocks.read('deckThemes', {}, documentNode);
      const themes = data.themes && typeof data.themes === 'object' ? data.themes : {};
      const theme = typeof data.active === 'string' && hasOwn(themes, data.active) && themes[data.active] && typeof themes[data.active] === 'object' ? themes[data.active] : {};
      return { name: typeof data.active === 'string' ? data.active : '', tokens: this.themeTokens(theme) };
    },
    /** All theme tokens of a theme object: its valid values, else the CSS's own ('' for an unset --color-accent-text). */
    themeTokens(theme) {
      const tokens = {};
      COLOR_SETTINGS.forEach(({ token }) => { tokens[token] = isHexColor(theme[token]) ? theme[token].toLowerCase() : colorSettings.cssDefaults[token]; });
      THEME_STYLE_TOKENS.forEach(token => { tokens[token] = isStyleValue(token, theme[token]) ? theme[token] : this.cssRootValue(token); });
      return tokens;
    },
    /** A token's value in the CSS's :root rule (section 2), '' when it has none. */
    cssRootValue(token) {
      if (!this.rootValues) {
        this.rootValues = {};
        runSafely('theme defaults', () => {
          const rule = Array.from(document.styleSheets[0].cssRules).find(item => item.selectorText === ':root');
          if (rule) THEME_STYLE_TOKENS.forEach(name => { this.rootValues[name] = rule.style.getPropertyValue(name).trim(); });
        });
      }
      return this.rootValues[token] || '';
    },
    /** Shows a still picture in a theme of its own: its tokens on the picture's box (the page's theme stays as it is). */
    paintTheme(box, theme) {
      if (!box || !theme) return;
      Object.keys(theme.tokens).forEach(token => {
        if (theme.tokens[token]) box.style.setProperty(token, theme.tokens[token]);
        else if (token === '--color-accent-text') box.style.setProperty(token, 'initial');   // (unset: the rules fall back to the accent)
        else if (token === '--font-numbers') box.style.setProperty(token, 'var(--font-display)');   // (unset: the numbers follow this picture's own display font, not the page theme's numbers font)
      });
      ['display', 'body', 'mono'].forEach(kind => box.style.setProperty('--font-theme-' + kind, 'var(--font-' + kind + ')'));
      box.style.colorScheme = isDarkColor(theme.tokens['--color-background']) ? 'dark' : 'light';
    },
    /** The theme to use for a restored version: the name of a theme that looks like the version's own (kept in this browser when this file has none), null when the screen already looks so. */
    themeToTake(documentNode) {
      const data = dataBlocks.read('deckThemes', {}, documentNode), active = typeof data.active === 'string' ? data.active : '';
      const theme = data.themes && hasOwn(data.themes, active) && data.themes[active];
      if (!theme || typeof theme !== 'object') return null;
      const look = tokens => JSON.stringify(this.themeTokens(tokens || {})), want = look(theme);
      if (look(colorSettings.currentWithLook()) === want) return null;
      const base = cleanThemeName(active, 'Restored');
      let name = base;
      for (let n = 2; themeLibrary.colorsOf(name) && look(themeLibrary.colorsOf(name)) !== want; n++) name = base + ' ' + n;   // (never replaces a theme of that name)
      if (!themeLibrary.colorsOf(name)) themeLibrary.save(name, Object.fromEntries(Object.entries(theme).filter(([token, value]) => /^--[\w-]+$/.test(token) && (isHexColor(value) || isStyleValue(token, value)))));
      return name;
    },
    /** Restore: the version becomes the work in the editor, as ONE undo step (an unsaved change). The model is read the
        way Undo reads a step: a snapshot of that file, put in through editor.restore, after recording the present state. */
    async restore(meta, row) {
      const model = editor.model, opening = editor.openTicket;
      const html = await this.load(meta);
      if (!editor.isOpen() || editor.model !== model || editor.openTicket !== opening) return;   // (the editor was closed, or the work discarded, while the version was read)
      const other = html === null ? null : new DOMParser().parseFromString(html, 'text/html');
      if (!other || !other.getElementById('deck') || !other.getElementById('stage') || !other.querySelector('#stage > section.scene')) { showToast(ui('editor.versionsUnreadable')); return; }
      editorCanvas.finishTyping();
      const own = editor.model;
      let step;
      try {
        editor.model = other;   // (only for reading the snapshot)
        step = editor.snapshot();
      } finally {
        editor.model = own;
      }
      const here = editor.selected && editor.selected.getAttribute('data-name');   // (the slide you are on stays, when the version has it)
      const sceneNames = Array.from(other.querySelectorAll('#stage > section.scene'), scene => scene.getAttribute('data-name'));
      step.selectedName = sceneNames.includes(here) ? here : sceneNames[0];
      step.selectedPath = null;
      // the id that settings, drafts and the place to save go by: a new talk's own when the version is of that talk, else the opened file's (never the new talk's: Save would write this version over its file)
      const itsId = other.getElementById('deck').getAttribute('data-deck-id');
      step.deckAttributes[UNDO_DECK_ATTRIBUTES.indexOf('data-deck-id')] = itsId && [editor.freshDeckId, editor.freshFile && editor.freshFile.deckId].includes(itsId) ? itsId : deck.getAttribute('data-deck-id');
      if (row.isConnected && !row.closest('.editor-dialog').hidden) editor.closeDialog();   // (never a window opened since)
      const theme = this.themeToTake ? this.themeToTake(other) : null;   // (the version's theme comes back with it, in the same undo step)
      editor.nextLabel = ui('editor.historyRestoreVersion');
      editor.nextThemeChange = !!theme;
      try {
        editor.record();   // the present work: what Undo comes back to
      } finally {
        editor.nextLabel = null;
        editor.nextThemeChange = false;
      }
      if (theme) colorSettings.useTheme(theme);
      editor.restore(step);
      showToast(ui('editor.versionsRestored', { time: this.labelOf(meta) }));
    },
  };

