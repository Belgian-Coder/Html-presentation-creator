/* EDITOR-ONLY-START: "Export without editor" leaves the editor (sections 17-20c) out */
  /* ===========================================================================
     17. EDITOR (press E, or the pencil button): make and change the presentation
     The editor works on a copy of this file's HTML (the "model": a document
     built from ORIGINAL_HTML), never on the running slides. You see the
     slides in a list on the left, the chosen slide in the middle, and its
     settings on the right (section 18 draws the middle and the Element tab).
       Save (Ctrl+S)        writes the model into this HTML file itself. Chrome
                            and Edge ask once which file that is (pick this
                            file), then save into it directly; the page then
                            opens the saved file again.
       Save as new file     writes a separate presentation file.
       New presentation     an empty presentation with the theme and templates.
       Play from here       opens the edited presentation in a new tab.
     Every change is kept as a draft in this browser until you save, so a
     closed tab loses nothing. Undo / redo: Ctrl+Z / Ctrl+Y (outside a text).
     Saved files stay readable for people and AI tools: the HTML keeps its
     comments and layout, slides get a numbered banner comment, and images
     go into the ASSETS block instead of the slides.
     Slides with their own script (slideBehaviours, e.g. the car) are locked:
     their texts, numbers and images can change, their layout cannot.
     =========================================================================== */

  /** Whether the browser database stopped answering (the time it was given up on, or 0): the editor then opens without drafts and says so. */
  const editorStorage = { stalledAt: 0 };
  /** A small key-value store in the browser database, per deck: the draft and the file to save into. */
  function editorStore(storeName) {
    const openDatabase = () => new Promise((resolve, reject) => {
      const request = indexedDB.open(DECK_ID + '-deck-editor', 1);
      request.onupgradeneeded = () => ['drafts', 'files'].forEach(name => {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
      });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const work = async (mode, action) => {
      try {
        const database = await openDatabase();
        const result = await new Promise((resolve, reject) => {
          const transaction = database.transaction(storeName, mode);
          const request = action(transaction.objectStore(storeName));
          transaction.oncomplete = () => { database.close(); resolve(request.result); };
          transaction.onerror = transaction.onabort = () => { database.close(); reject(transaction.error); };
        });
        editorStorage.stalledAt = 0;   // it answers (again)
        return result;
      } catch (error) {
        return undefined;   // the browser blocks its database: no draft, the file is asked again
      }
    };
    // a database that never answers must not hold the editor: after a few seconds the call gives up (the answer is "nothing"),
    // and for half a minute the next calls give up at once
    const run = (mode, action) => {
      if (editorStorage.stalledAt && Date.now() - editorStorage.stalledAt < CONFIG.editor.storageRetryMs) return Promise.resolve(undefined);
      let timer;
      const giveUp = new Promise(resolve => { timer = setTimeout(() => { editorStorage.stalledAt = Date.now(); resolve(undefined); }, CONFIG.editor.storageWaitMs); });
      return Promise.race([work(mode, action), giveUp]).finally(() => clearTimeout(timer));
    };
    return {
      get: key => run('readonly', store => store.get(key)),
      keys: () => run('readonly', store => store.getAllKeys()),
      set: (key, value) => run('readwrite', store => store.put(value, key)),
      remove: key => run('readwrite', store => store.delete(key)),
    };
  }
  const editorDrafts = editorStore('drafts');
  const editorFiles = editorStore('files');

  /* ---- Drafts: one per version of the file (deck id + the file's fingerprint) AND per page (tab): another copy of the
     file with the same deck id, or a second tab on the same file, keeps its own draft instead of replacing this one.
     When the editor opens, every draft of this version is offered, newest first (loadModel). (Older editors kept
     'draft-<fingerprint>', or one 'draft' per deck id: offered the same way, the shared one only for this version.) ---- */
  const EDITOR_PAGE = Math.random().toString(36).slice(2, 10);   // this page load (after a reload its draft is another page's: offered)
  function draftKey() { return 'draft-' + fileFingerprint() + '~' + EDITOR_PAGE; }
  /** Pages that keep a draft say so every few seconds (a time in localStorage, until when this page counts as open; removed when the
      page is left): another page only offers or removes the drafts of pages that are gone. A hidden page may wake only once a minute. */
  const livePages = {
    started: false,
    key: page => DECK_ID + '-deck.live.' + page,
    /** Says "this page is open" for the next while. */
    beat() { if (this.gone) return; try { localStorage.setItem(this.key(EDITOR_PAGE), String(Date.now() + (document.hidden ? 150000 : 3 * CONFIG.editor.liveBeatMs))); } catch (error) { /* no storage: every other page's draft counts as left over */ } },
    /** This page is left: its draft is then a left-over one. */
    leave() { this.gone = true; try { localStorage.removeItem(this.key(EDITOR_PAGE)); } catch (error) { /* nothing */ } },   // (gone: a visibilitychange after pagehide must not mark the page live again)
    /** From the first draft on: a beat now, then every few seconds while the page is open (also checks the page's own draft is still there). */
    start() {
      if (this.started) return;
      this.started = true;
      this.beat();
      setInterval(() => { this.beat(); editor.keepOwnDraft(); }, CONFIG.editor.liveBeatMs);
      window.addEventListener('pagehide', () => this.leave());
      window.addEventListener('pageshow', () => { this.gone = false; this.beat(); });   // (back from the back-forward cache: live again)
      document.addEventListener('visibilitychange', () => { this.beat(); if (!document.hidden) editor.keepOwnDraft(); });
    },
    /** Is the page with this id open now? (This page: yes.) `draftAt`: when that page last wrote its draft. A page that is frozen
        (a background tab, a sleeping laptop) stops beating but may wake and write again: its mark ran out, yet a draft written
        within the last few beats says it is still there. */
    isOpen(page, draftAt) {
      if (page === EDITOR_PAGE) return true;
      try {
        const until = Number(localStorage.getItem(this.key(page)));
        if (until > Date.now()) return true;
        if (until && Number.isFinite(draftAt) && Date.now() - draftAt < 3 * CONFIG.editor.liveBeatMs) return true;   // (frozen, not gone: the mark stays)
        if (until) localStorage.removeItem(this.key(page));   // (a page that crashed: its mark is cleaned up)
      } catch (error) { /* nothing */ }
      return false;
    },
    /** Does the page that wrote this draft (the part of the key after ~) still run? `draft`: the stored draft, when read. */
    ownerOpen(draftKeyText, draft) {
      const page = typeof draftKeyText === 'string' ? draftKeyText.split('~')[1] : '';
      return !!page && this.isOpen(page, draft && draft.at);
    },
  };
  /** This file version's drafts (of every tab, and of older editors), newest first: [{ key, draft }]. */
  async function readDrafts() {
    const own = 'draft-' + fileFingerprint();
    const found = [];
    for (const key of (await editorDrafts.keys()) || []) {
      if (key !== 'draft' && key !== own && !(typeof key === 'string' && key.startsWith(own + '~'))) continue;
      const draft = await editorDrafts.get(key);
      if (!draft || typeof draft.html !== 'string') continue;
      if (livePages.ownerOpen(key, draft) && key !== draftKey()) continue;   // (the work of a tab that is still open is not left over)
      if (key === 'draft' && draft.base !== fileFingerprint()) continue;   // (the old shared draft: only when it is of this version)
      found.push({ key, draft });
    }
    return found.sort((a, b) => (b.draft.at || 0) - (a.draft.at || 0));
  }
  /** The one question about unsaved work: its time and how many older drafts there are. Resolves 'restore', 'later' or 'discard'. */
  function askAboutDraft(time, older) {
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.className = 'draft-ask';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      const card = document.createElement('div');
      card.className = 'draft-ask-card';
      const text = document.createElement('p');
      text.textContent = ui('editor.draftAsk', { time }) + (older > 0 ? ' ' + ui(older === 1 ? 'editor.draftAskOlder1' : 'editor.draftAskOlder', { count: older }) : '');
      const buttons = document.createElement('div');
      buttons.className = 'draft-ask-buttons';
      const choices = [['restore', 'editor.draftRestore'], ['later', 'editor.draftLater'], ['discard', older > 0 ? 'editor.draftDiscardAll' : 'editor.draftDiscard']];
      const made = choices.map(([choice, key]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = ui(key);
        if (choice === 'restore') button.className = 'is-primary';
        button.addEventListener('click', () => { box.remove(); resolve(choice); });
        buttons.appendChild(button);
        return button;
      });
      // the keyboard stays in the question: Tab cycles, Escape keeps the drafts for later, no shortcut of the slides fires
      box.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Escape') { event.preventDefault(); box.remove(); resolve('later'); return; }
        if (event.key !== 'Tab') return;
        const at = made.indexOf(document.activeElement);
        event.preventDefault();
        made[(at + (event.shiftKey ? made.length - 1 : 1)) % made.length].focus();
      });
      card.append(text, buttons);
      box.appendChild(card);
      deck.appendChild(box);
      made[0].focus();
    });
  }
  /** Removes drafts of other file versions (and the old shared 'draft' key) older than CONFIG.editor.draftKeepDays. */
  async function pruneDrafts() {
    const keys = (await editorDrafts.keys()) || [];
    const oldest = Date.now() - CONFIG.editor.draftKeepDays * 86400000;
    for (const key of keys) {
      if (key === 'draft') {   // the old shared draft (older editors): removed too once old, unless it is this file version's
        const shared = await editorDrafts.get(key);
        if (!shared || (shared.base !== fileFingerprint() && !(shared.at > oldest))) await editorDrafts.remove(key);
        continue;
      }
      if (typeof key !== 'string' || !key.startsWith('draft-') || key === draftKey()) continue;
      const draft = await editorDrafts.get(key);
      if (livePages.ownerOpen(key, draft)) continue;
      if (!draft || !(draft.at > oldest)) await editorDrafts.remove(key);
    }
  }

  /* ---- Earlier versions: every Save also keeps a copy of the saved file in this browser (IndexedDB, per deck id) ----
     The last 15 saves, plus one copy of the file as it was when the editor first opened in this browser session
     (kept in sessionStorage: a Save reloads the page, and the first copy must survive that). Copies are gzip-compressed
     where the browser can (CompressionStream). File > Earlier versions lists them; Restore loads one into the editor
     as an unsaved change (one undo step: the same snapshot mechanism as Undo, so the file's deck id, the draft and the
     browser settings stay as they are); Download saves one as a separate .html file. Nothing here may stop a Save:
     every failure is swallowed. */
  const editorVersions = {
    keepSaves: 15,
    /** Opens (or makes) the versions database: a small "meta" store (time, slides, title) and a "data" store (the bytes). */
    openDatabase() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') { reject(new Error('no IndexedDB')); return; }
        const request = indexedDB.open(DECK_ID + '-deck-versions', 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('meta', { keyPath: 'id' });
          request.result.createObjectStore('data');
        };
        let gaveUp = false;
        const timer = setTimeout(() => { gaveUp = true; reject(new Error('no answer')); }, CONFIG.editor.storageWaitMs);   // (a database that never answers)
        request.onsuccess = () => { clearTimeout(timer); if (gaveUp) request.result.close(); else resolve(request.result); };
        request.onerror = () => { clearTimeout(timer); reject(request.error); };
        request.onblocked = () => { clearTimeout(timer); reject(new Error('blocked')); };
      });
    },
    /** Runs `work(metaStore, dataStore)` in one transaction; resolves when it is complete, rejects on any error (a full disk too). */
    transact(database, mode, work) {
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(['meta', 'data'], mode);
        const result = work(transaction.objectStore('meta'), transaction.objectStore('data'));
        transaction.oncomplete = () => resolve(result && result.result);
        transaction.onerror = transaction.onabort = () => reject(transaction.error || new Error('aborted'));
      });
    },
    /** The text as bytes: gzip when the browser has CompressionStream, else plain. */
    async pack(html) {
      if (typeof CompressionStream === 'function') {
        try {
          const bytes = await new Response(new Blob([html]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
          return { gzip: true, bytes };
        } catch (error) { /* plain below */ }
      }
      return { gzip: false, bytes: await new Blob([html]).arrayBuffer() };
    },
    /** The text of a kept version, from its meta record and bytes. */
    async unpack(meta, bytes) {
      const blob = new Blob([bytes]);
      if (!meta.gzip) return blob.text();
      return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text();
    },
    /** Keeps `html` (the file as saved, with its stamp `savedAt`, or as opened) as a version. Never throws; true when it is kept. */
    async keep(html, kind, savedAt) {
      let database = null;
      try {
        database = await this.openDatabase();
        const packed = await this.pack(html);
        const scenes = editor.model ? editor.modelScenes() : [];
        const now = Date.now();
        // its place in the file's line of saves (ofThisFile): a save is the file it wrote (its stamp), made from this one
        const line = kind === 'save' && savedAt ? { self: savedAt, parent: fileLineage() } : { self: fileLineage(), parent: null };
        const meta = { id: kind === 'opened' ? 'opened:' + line.self : now, kind, at: now, self: line.self, parent: line.parent, file: currentFileName(), slides: scenes.length, title: scenes[0] ? (scenes[0].getAttribute('data-title') || scenes[0].getAttribute('data-name') || '') : '', gzip: packed.gzip,
          marks: scenes.map(scene => [scene.getAttribute('data-name') || '', scene.getAttribute('data-title') || '', this.hashOf(scene.outerHTML)]) };   // (what changed since the version before: changeText)
        const write = () => this.transact(database, 'readwrite', (metaStore, dataStore) => { metaStore.put(meta); dataStore.put(packed.bytes, meta.id); });
        try {
          await write();
        } catch (error) {   // no room left: the oldest save goes, then one more try
          await this.dropOldest(database, 1);
          await write();
        }
        await this.dropOldest(database, 0);   // keeps only the newest fifteen saves
        return true;
      } catch (error) {
        return false;
      } finally {
        if (database) database.close();
      }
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
    /** Removes the oldest saves so that at most (keepSaves - spare) stay. */
    async dropOldest(database, spare) {
      const all = await this.transact(database, 'readonly', metaStore => metaStore.getAll());
      const saves = (all || []).filter(meta => meta.kind === 'save' && !meta.pin).sort((a, b) => a.at - b.at);   // (a kept version, Keep this version, never goes)
      const opened = (all || []).filter(meta => meta.kind === 'opened' && !meta.pin).sort((a, b) => a.at - b.at);   // (one per copy opened: the newest five stay)
      const surplus = saves.slice(0, Math.max(0, saves.length - (this.keepSaves - spare))).concat(opened.slice(0, Math.max(0, opened.length - 5)));
      if (!surplus.length) return;
      // a save that goes leaves a small mark of its place in the line ('gone': no text), so a kept version further back still belongs to it
      await this.transact(database, 'readwrite', (metaStore, dataStore) => surplus.forEach(meta => {
        if (meta.kind === 'save' && meta.self) metaStore.put({ id: meta.id, kind: 'gone', at: meta.at, self: meta.self, parent: meta.parent }); else metaStore.delete(meta.id);
        dataStore.delete(meta.id);
      }));
    },
    /** After a Save: keeps the saved file, but gives up after a few seconds (the page reloads right after). */
    keepSaved(html, savedAt) {
      return Promise.race([this.keep(html, 'save', savedAt), new Promise(resolve => setTimeout(resolve, 4000))]);
    },
    /** The stamps of this file's line: the file itself and every save that led to it (each names the file it was made from;
        a save that was dropped left a mark of its place, so a kept version further back is still found). */
    lineOf(entries) {
      const bySelf = new Map(entries.filter(meta => (meta.kind === 'save' || meta.kind === 'gone') && meta.self).map(meta => [meta.self, meta]));
      const line = new Set();
      for (let at = fileLineage(); at && !line.has(at); at = bySelf.has(at) ? bySelf.get(at).parent : null) line.add(at);
      return line;
    },
    /** The versions in this file's line: the saves that led to it and the copies kept when one of those was opened, the kept
        ones among them too. Another copy of the file with the same deck id has its own line from where they parted; versions
        kept before lines existed show for every copy. */
    ofThisFile(entries) {
      const line = this.lineOf(entries);
      return entries.filter(meta => meta.kind !== 'gone' && (!meta.self || line.has(meta.self)));
    },
    /** The kept versions of other copies (not in this file's line): shown apart, with where they come from, never lost from view. */
    otherCopyPins(entries) {
      const line = this.lineOf(entries);
      return entries.filter(meta => meta.pin && meta.kind !== 'gone' && meta.self && !line.has(meta.self));
    },
    /** The first time the editor opens in this browser session: keeps the file as it is then ("When you opened it"). */
    keepWhenOpened(html) {
      const flag = DECK_ID + '-deck.versionsOpened';
      try {
        if (sessionStorage.getItem(flag)) return;
        sessionStorage.setItem(flag, '1');
      } catch (error) { /* no session storage: kept once per page load */ }
      setTimeout(() => this.keep(html, 'opened'), 0);   // (after the editor has appeared)
    },
    /** "Today 14:32", "Yesterday 09:05", or "2026-11-20 16:40". */
    timeLabel(at) {
      const date = new Date(at), today = new Date();
      const day = value => value.getFullYear() * 10000 + value.getMonth() * 100 + value.getDate();
      const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
      const pad = number => String(number).padStart(2, '0');
      const dateText = date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
      const dayText = day(date) === day(today) ? ui('editor.versionsToday') : day(date) === day(yesterday) ? ui('editor.versionsYesterday') : dateText;
      return dayText + ' ' + formatClockTime(date);
    },
    /** The file name of a downloaded version: "Presentation-2026-11-27-1432.html". */
    downloadName(at) {
      const date = new Date(at), pad = number => String(number).padStart(2, '0');
      return currentFileName().replace(/\.html?$/i, '') + '-' + date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + '-' + pad(date.getHours()) + pad(date.getMinutes()) + '.html';
    },
    /** The text of one kept version, or null. */
    async load(meta) {
      let database = null;
      try {
        database = await this.openDatabase();
        const bytes = await this.transact(database, 'readonly', (metaStore, dataStore) => dataStore.get(meta.id));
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
        try { entries = await this.transact(database, 'readonly', metaStore => metaStore.getAll()); } finally { database.close(); }
      } catch (error) { /* a private window, or blocked site data */ }
      if (!entries) { showToast(ui('editor.versionsNone')); return; }
      const others = this.otherCopyPins(entries).sort((a, b) => b.at - a.at);   // (kept ones of another copy with the same deck id: apart, below)
      entries = this.ofThisFile(entries);   // (not those of another copy with the same deck id)
      entries.sort((a, b) => b.at - a.at);
      const changes = new Map(entries.map((meta, number) => [meta, this.changeText(meta, entries[number + 1])]));   // (each compared with the next older version)
      const oldest = entries[entries.length - 1];
      entries = entries.filter(meta => meta.pin).concat(entries.filter(meta => !meta.pin));   // the kept versions on top
      const dialog = editor.openDialog(ui('editor.versionsTitle'), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const note = document.createElement('p');
      note.className = 'editor-note';
      note.style.gridColumn = '1 / -1';
      note.textContent = ui(entries.length || others.length ? 'editor.versionsNote' : 'editor.versionsEmpty') + (entries.length || others.length ? ' ' + ui('versions.keepHint') : '');
      grid.appendChild(note);
      const list = document.createElement('div');
      list.className = 'editor-versions';
      grid.appendChild(list);
      const addRow = (meta, origin) => {
        const row = document.createElement('div');
        row.className = 'editor-version';
        row.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><div class="editor-version-text"><b></b><span></span></div>' +
          '<button data-version="compare"></button><button data-version="restore"></button><button data-version="download"></button>';
        row.querySelector('b').textContent = this.timeLabel(meta.at) + ' · ' + (meta.slides === 1 ? ui('editor.versionsSlide') : ui('editor.versionsSlides', { count: meta.slides }));
        const change = changes.get(meta);
        row.querySelector('.editor-version-text span').textContent = [meta.kind === 'opened' ? ui('editor.versionsOpened') : '', change || (meta === oldest && meta.kind !== 'opened' ? ui('editor.versionsOldest') : '') || (meta.kind === 'opened' ? '' : meta.title || '')].filter(Boolean).join(' · ');
        row.querySelector('[data-version="restore"]').textContent = ui('editor.versionsRestore');
        row.querySelector('[data-version="download"]').textContent = ui('editor.versionsDownload');
        row.querySelector('[data-version="compare"]').textContent = ui('versions.compare');
        row.querySelector('[data-version="compare"]').title = ui('versions.compareTooltip');
        row.querySelector('[data-version="compare"]').addEventListener('click', () => this.compare(meta));
        row.querySelector('[data-version="restore"]').addEventListener('click', () => this.restore(meta));
        row.querySelector('[data-version="download"]').addEventListener('click', () => this.download(meta));
        if (origin) {   // a kept version of another copy: where it comes from
          const from = document.createElement('span');
          from.className = 'editor-version-note';
          from.textContent = ui('versions.otherCopyOrigin', { file: meta.file || ui('versions.otherCopyUnknown'), time: this.timeLabel(meta.at) });
          row.querySelector('.editor-version-text').appendChild(from);
        }
        this.dressPin(row, meta);
        list.appendChild(row);
      };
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
    /* ---- Keep this version: a version pinned with a short name and a note (meta.pin = { name, note, at }) stays for good:
       the rotation of the last 15 saves leaves it alone (dropOldest), it shows on top, and Rename or Unpin change it ---- */
    /** "Client approved (Today 14:32)" for a kept version, else its time. */
    labelOf(meta) { return meta.pin ? meta.pin.name + ' (' + this.timeLabel(meta.at) + ')' : this.timeLabel(meta.at); },
    /** A row's keep part: Keep this version; or, kept, its name, note, Rename and Unpin. */
    dressPin(row, meta) {
      const text = row.querySelector('.editor-version-text');
      const button = (kind, label, tooltip) => {
        const element = document.createElement('button');
        element.dataset.version = kind;
        element.textContent = ui(label);
        if (tooltip) element.title = ui(tooltip);
        row.querySelector('[data-version="compare"]').before(element);
        return element;
      };
      if (!meta.pin) {
        button('pin', 'versions.pin', 'versions.pinTooltip').addEventListener('click', () => this.askPin(row, meta));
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
      button('pin', 'versions.rename').addEventListener('click', () => this.askPin(row, meta));
      button('unpin', 'versions.unpin', 'versions.unpinTooltip').addEventListener('click', () => this.setPin(meta, null));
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
      const updated = Object.assign({}, meta);
      if (pin) updated.pin = pin; else delete updated.pin;
      let database = null, ok = false;
      try {
        database = await this.openDatabase();
        await this.transact(database, 'readwrite', metaStore => metaStore.put(updated));
        ok = true;
      } catch (error) { /* a private window, or full storage: said below */ } finally {
        if (database) database.close();
      }
      if (!ok) { showToast(ui('versions.pinFailed')); return; }
      showToast(ui(pin ? 'versions.pinDone' : meta.kind === 'opened' ? 'versions.unpinDoneOpened' : 'versions.unpinDone', { name: (pin || meta.pin).name }));   // (a copy kept when a file was opened goes by another count)
      await this.open();   // (the kept ones on top)
    },
    /** The first slide of each version as a still picture, one after the other (each file is read and parsed in turn). */
    async fillThumbnails(list, entries) {
      const rows = Array.from(list.querySelectorAll('.editor-version'));   // (a heading between the groups is no row)
      for (let index = 0; index < entries.length; index++) {
        const html = await this.load(entries[index]);
        if (!list.isConnected) return;   // the window was closed or opened again
        runSafely('version picture', () => {
          const other = html && new DOMParser().parseFromString(html, 'text/html');   // (an inert document)
          const scene = other && other.querySelector('#stage > section.scene');
          if (scene) rows[index].querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, readAssetsOf(other)));
          if (scene) this.paintTheme(rows[index].querySelector('.editor-thumb'), this.themeOf(other));   // (in that version's own theme)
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
    /** Restore: the version becomes the work in the editor, as ONE undo step (an unsaved change). The model is read the
        way Undo reads a step: a snapshot of that file, put in through editor.restore, after recording the present state. */
    async restore(meta) {
      const html = await this.load(meta);
      const other = html === null ? null : new DOMParser().parseFromString(html, 'text/html');
      if (!other || !other.getElementById('stage') || !other.querySelector('#stage > section.scene')) { showToast(ui('editor.versionsUnreadable')); return; }
      editorCanvas.finishTyping();
      const own = editor.model;
      let step;
      try {
        editor.model = other;   // (only for reading the snapshot)
        step = editor.snapshot();
      } finally {
        editor.model = own;
      }
      step.selectedName = other.querySelector('#stage > section.scene').getAttribute('data-name');
      step.selectedPath = null;
      editor.closeDialog();
      editor.nextLabel = ui('editor.historyRestoreVersion');
      try {
        editor.record();   // the present work: what Undo comes back to
      } finally {
        editor.nextLabel = null;
      }
      editor.restore(step);
      showToast(ui('editor.versionsRestored', { time: this.labelOf(meta) }));
    },

    /* ---- Compare with now: a version's slides next to the editor's, matched by data-name (added, removed, changed,
       moved, the same), still pictures of both sides (drawn when they scroll into view), the words added and taken
       out; Bring back this slide puts one slide of the version back (ONE undo step), Restore all is restore() ---- */
    comparing: null,      // { meta, other (the version's parsed document), assets, showSame }
    pendingPictures: new WeakMap(),   // picture box -> [slide, assets]: drawn once it scrolls into view
    /** Compare with now: reads the version, then shows the comparison in the same window. */
    async compare(meta) {
      const html = await this.load(meta);
      const other = html === null ? null : new DOMParser().parseFromString(html, 'text/html');
      if (!other || !other.getElementById('stage') || !other.querySelector('#stage > section.scene')) { showToast(ui('editor.versionsUnreadable')); return; }
      editorCanvas.finishTyping();
      const animationBlock = other.getElementById('deckAnimations');
      this.comparing = { meta, other, assets: readAssetsOf(other), animations: parseJsonOr(animationBlock && animationBlock.textContent, {}) || {}, theme: this.themeOf(other), showSame: false };
      this.renderCompare();
    },
    /** The slides of the version (then) and of the editor (now), matched by name, in the order of now; a removed slide
        follows the slide it followed then: [{ status: 'added' | 'removed' | 'changed' | 'moved' | 'same', then, now, moved }]. */
    compareRows(thenScenes, nowScenes, uses) {
      const nameOf = scene => scene.getAttribute('data-name') || '';
      const thenByName = new Map(thenScenes.map(scene => [nameOf(scene), scene]));
      const nowNames = new Set(nowScenes.map(nameOf));
      const inOrder = this.longestCommonOrder(thenScenes.map(nameOf).filter(name => nowNames.has(name)), nowScenes.map(nameOf).filter(name => thenByName.has(name)));
      const removedAfter = new Map();   // the slide before it then (one that is still there) -> the removed slides; '' at the start
      let anchor = '';
      thenScenes.forEach(scene => {
        if (nowNames.has(nameOf(scene))) { anchor = nameOf(scene); return; }
        if (!removedAfter.has(anchor)) removedAfter.set(anchor, []);
        removedAfter.get(anchor).push(scene);
      });
      const rows = [];
      const addRemoved = key => (removedAfter.get(key) || []).forEach(scene => rows.push({ status: 'removed', then: scene, now: null, moved: false }));
      addRemoved('');
      nowScenes.forEach(scene => {
        const then = thenByName.get(nameOf(scene));
        if (!then) { rows.push({ status: 'added', then: null, now: scene, moved: false }); return; }
        const moved = !inOrder.has(nameOf(scene));
        const hidden = uses ? this.hiddenChanges(then, scene, uses) : { pictures: false, animations: false };   // (same HTML, other picture or animation)
        const changed = then.outerHTML !== scene.outerHTML || hidden.pictures || hidden.animations;
        rows.push({ status: changed ? 'changed' : moved ? 'moved' : 'same', then, now: scene, moved, hidden });
        addRemoved(nameOf(scene));
      });
      return rows;
    },
    /** The pictures (data-asset paths) and animations (data-animation names) a slide uses. */
    usesOf(scene) {
      const pictures = new Set(), animations = new Set();
      [scene, ...scene.querySelectorAll('*')].forEach(node => {
        ['data-asset', 'data-asset-poster', 'data-asset-background', 'data-narration', 'data-narration-captions'].forEach(attribute => { if (node.getAttribute(attribute)) pictures.add(node.getAttribute(attribute)); });   // (the last two: a slide's narration and captions)
        if (node.getAttribute('data-animation')) animations.add(node.getAttribute('data-animation'));
      });
      return { pictures, animations };
    },
    /** Whether a picture a slide uses has other data (the same path, new bytes) or an animation it uses has another definition. */
    hiddenChanges(then, now, uses) {
      const before = this.usesOf(then), after = this.usesOf(now);
      const differs = (names, older, newer, same) => Array.from(names).some(name => hasOwn(older, name) !== hasOwn(newer, name) || (hasOwn(older, name) && !same(older[name], newer[name])));
      const pictures = differs(new Set([...before.pictures, ...after.pictures]), uses.thenAssets, uses.nowAssets, (a, b) => a === b);
      const animations = differs(new Set([...before.animations, ...after.animations]), uses.thenAnimations, uses.nowAnimations, (a, b) => JSON.stringify(a) === JSON.stringify(b));
      return { pictures, animations };
    },
    /** A file's active theme as the tokens it puts on the page (colours, fonts, look), each checked; the CSS's own for the rest. */
    themeOf(documentNode) {
      const block = documentNode.getElementById('deckThemes');
      const data = parseJsonOr(block && block.textContent, {}) || {};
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
    /** The changes to the whole presentation (theme, fonts, custom CSS and JavaScript) between a version and now. */
    deckChanges(other) {
      const changes = [];
      const then = this.themeOf(other);
      const nowName = colorSettings.hasOverrides() ? '' : (colorSettings.activeThemeName() || '');
      if (JSON.stringify(then.tokens) !== JSON.stringify(this.themeTokens(colorSettings.currentWithLook()))) {
        changes.push(ui('versions.deckTheme', { then: then.name || ui('versions.deckThemeCustom'), now: nowName || ui('versions.deckThemeCustom') }));
      }
      const text = (documentNode, id) => { const block = documentNode.getElementById(id); return block ? block.textContent.trim() : ''; };
      const deckAttributes = documentNode => { const deck = documentNode.getElementById('deck'); return deck ? ['data-font-headings', 'data-font-text', 'data-text-scale'].map(name => deck.getAttribute(name) || '').join('|') : ''; };
      if (deckAttributes(other) !== deckAttributes(editor.model) || text(other, 'deckFonts') !== text(editor.model, 'deckFonts')) changes.push(ui('versions.deckFonts'));
      if (text(other, 'deckCustomCss') !== text(editor.model, 'deckCustomCss')) changes.push(ui('versions.deckCss'));
      if (text(other, 'deckCustomJs') !== text(editor.model, 'deckCustomJs')) changes.push(ui('versions.deckJs'));
      return changes;
    },
    /** The names of both lists that keep their order (a longest common subsequence): the others moved. */
    longestCommonOrder(first, second) {
      const table = Array.from({ length: first.length + 1 }, () => new Array(second.length + 1).fill(0));
      for (let i = first.length - 1; i >= 0; i--) {
        for (let j = second.length - 1; j >= 0; j--) table[i][j] = first[i] === second[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      }
      const kept = new Set();
      for (let i = 0, j = 0; i < first.length && j < second.length;) {
        if (first[i] === second[j]) { kept.add(first[i]); i++; j++; } else if (table[i + 1][j] >= table[i][j + 1]) i++; else j++;
      }
      return kept;
    },
    /** The words added and taken out between two states of a slide (its notes apart), and whether its notes changed. */
    wordChanges(then, now) {
      const words = scene => {
        const copy = scene.cloneNode(true);
        copy.querySelectorAll('.speaker-notes, script, style').forEach(node => node.remove());
        return (copy.textContent.match(/[\p{L}\p{N}][\p{L}\p{N}'’%-]*/gu) || []);
      };
      const without = (list, taken) => {
        const left = new Map();
        taken.forEach(word => left.set(word, (left.get(word) || 0) + 1));
        return list.filter(word => { if (left.get(word) > 0) { left.set(word, left.get(word) - 1); return false; } return true; });
      };
      const notes = scene => { const block = scene.querySelector('.speaker-notes'); return block ? block.textContent.replace(/\s+/g, ' ').trim() : ''; };
      const thenWords = words(then), nowWords = words(now);
      return { added: without(nowWords, thenWords), removed: without(thenWords, nowWords), notes: notes(then) !== notes(now) };
    },
    /** "word word word …": at most 14 words. */
    wordList(words) { return words.slice(0, 14).join(' ') + (words.length > 14 ? ' …' : ''); },
    /** The comparison window: a bar (back, summary, Show the same, Restore all), the two headings, one row a slide. */
    renderCompare() {
      const { meta, other, assets, animations, showSame } = this.comparing;
      const card = editor.element.querySelector('.editor-dialog-card');
      const scrolled = !editor.element.querySelector('.editor-dialog').hidden && card.querySelector('.version-compare') ? card.scrollTop : 0;   // (after Bring back: the same place)
      const dialog = editor.openDialog(ui('versions.compareTitle', { time: this.labelOf(meta) }), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const thenScenes = Array.from(other.querySelectorAll('#stage > section.scene'));
      const nowScenes = editor.modelScenes();
      const nowAssets = editor.modelAssets();
      const rows = this.compareRows(thenScenes, nowScenes, { thenAssets: assets, nowAssets, thenAnimations: animations, nowAnimations: editor.animations() });
      const counts = { changed: 0, removed: 0, added: 0, moved: 0, same: 0 };
      rows.forEach(row => { counts[row.status]++; });
      const bar = document.createElement('div');
      bar.className = 'version-compare-bar';
      bar.innerHTML = '<button data-compare="back"></button><p class="editor-note"></p><label><input type="checkbox" data-compare="same"> <span></span></label><button data-compare="restore"></button>';
      bar.querySelector('[data-compare="back"]').textContent = ui('versions.compareBack');
      bar.querySelector('.editor-note').textContent = counts.changed + counts.removed + counts.added + counts.moved ? ui('versions.compareSummary', counts) : ui('versions.compareNoChange');
      bar.querySelector('label span').textContent = ui('versions.compareShowSame');
      bar.querySelector('[data-compare="same"]').checked = showSame;
      bar.querySelector('[data-compare="restore"]').textContent = ui('versions.compareRestoreAll');
      bar.querySelector('[data-compare="back"]').addEventListener('click', () => { this.comparing = null; this.open(); });
      bar.querySelector('[data-compare="same"]').addEventListener('change', event => { this.comparing.showSame = event.target.checked; this.renderCompare(); });
      bar.querySelector('[data-compare="restore"]').addEventListener('click', () => { this.comparing = null; this.restore(meta); });
      const head = document.createElement('div');
      head.className = 'version-compare-head';
      head.innerHTML = '<b></b><b></b>';
      head.children[0].textContent = ui('versions.compareThen', { time: this.labelOf(meta) });
      head.children[1].textContent = ui('versions.compareNow');
      const list = document.createElement('div');
      list.className = 'version-compare';
      const deckChanges = this.deckChanges(other);   // the whole presentation, apart from the slides
      if (deckChanges.length) {
        const deckBox = document.createElement('div');
        deckBox.className = 'version-compare-deck';
        const heading = document.createElement('b');
        heading.textContent = ui('versions.deckChanged');
        deckBox.appendChild(heading);
        deckChanges.forEach(change => { const item = document.createElement('span'); item.textContent = change; deckBox.appendChild(item); });
        grid.appendChild(deckBox);
      }
      rows.forEach(row => { if (row.status !== 'same' || showSame) list.appendChild(this.compareRow(row, thenScenes, nowScenes, assets, nowAssets)); });
      grid.prepend(bar);
      grid.append(head, list);
      scaleThumbnails(list);
      this.drawPicturesInView(list);
      if (scrolled) card.scrollTop = scrolled;
    },
    /** One row of the comparison: the slide then | now (a still picture for a changed, removed or added slide), its
        status, the words that changed, and Bring back this slide for a removed or changed one. */
    compareRow(row, thenScenes, nowScenes, thenAssets, nowAssets) {
      const element = document.createElement('div');
      element.className = 'version-compare-row';
      element.dataset.status = row.status;
      element.dataset.name = (row.then || row.now).getAttribute('data-name') || '';
      const pictured = row.status !== 'same' && row.status !== 'moved';
      const side = (scene, list, assets, missingKey) => {
        const box = document.createElement('div');
        box.className = 'version-compare-side';
        if (scene && pictured) {
          box.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div>';
          this.pendingPictures.set(box.firstChild, [scene, assets]);
          if (scene === row.then) this.paintTheme(box.firstChild, this.comparing.theme);   // (in that version's own theme)
        }
        const label = document.createElement('span');
        label.textContent = scene ? (list.indexOf(scene) + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name') || '') : ui(missingKey);
        if (!scene) label.className = 'is-missing';
        box.appendChild(label);
        return box;
      };
      element.append(side(row.then, thenScenes, thenAssets, 'versions.compareNotThen'), side(row.now, nowScenes, nowAssets, 'versions.compareNotNow'));
      const info = document.createElement('div');
      info.className = 'version-compare-info';
      const status = document.createElement('em');
      status.className = 'version-compare-status';
      const broughtBack = row.status !== 'same' && !!row.then && !!this.comparing.broughtBack && this.comparing.broughtBack.has(row.then.getAttribute('data-name'));
      status.textContent = broughtBack ? ui('versions.statusBroughtBack') : ui('versions.status' + row.status.charAt(0).toUpperCase() + row.status.slice(1));
      if (broughtBack) element.dataset.status = 'brought-back';
      info.appendChild(status);
      if (row.moved) {
        const moved = document.createElement('span');
        moved.textContent = (row.status === 'changed' ? ui('versions.statusMoved') + ': ' : '') + ui('versions.compareMovedFrom', { from: thenScenes.indexOf(row.then) + 1, to: nowScenes.indexOf(row.now) + 1 });
        info.appendChild(moved);
      }
      if (broughtBack) {   // brought back already: what differs is only what it needed here (new names, links taken out)
        const note = document.createElement('div');
        note.className = 'version-compare-words';
        note.textContent = ui('versions.broughtBackNote');
        info.appendChild(note);
      } else if (row.status === 'changed') {
        const change = this.wordChanges(row.then, row.now);
        const words = document.createElement('div');
        words.className = 'version-compare-words';
        const line = text => { const item = document.createElement('span'); item.textContent = text; words.appendChild(item); };
        if (change.added.length) line(ui('versions.compareWordsAdded', { words: this.wordList(change.added) }));
        if (change.removed.length) line(ui('versions.compareWordsRemoved', { words: this.wordList(change.removed) }));
        const hidden = row.hidden || {};
        if (hidden.pictures) line(ui('versions.comparePicturesChanged'));
        if (hidden.animations) line(ui('versions.compareAnimationsChanged'));
        if (!change.added.length && !change.removed.length && !change.notes && !hidden.pictures && !hidden.animations) line(ui('versions.compareLookOnly'));
        if (change.notes) line(ui('versions.compareNotesChanged'));
        info.appendChild(words);
      }
      if (!broughtBack && (row.status === 'changed' || row.status === 'removed')) {
        const button = document.createElement('button');
        button.dataset.compare = 'bring-back';
        button.textContent = ui('versions.bringBack');
        button.title = ui('versions.bringBackTooltip');
        button.addEventListener('click', () => this.bringBack(row.then));
        info.appendChild(button);
      }
      element.appendChild(info);
      return element;
    },
    /** The still pictures of the comparison are drawn only when they scroll into view (a long deck stays quick). */
    drawPicturesInView(list) {
      const draw = box => {
        const job = this.pendingPictures.get(box);
        if (!job) return;
        this.pendingPictures.delete(box);
        runSafely('version picture', () => box.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(job[0], job[1])));
      };
      const boxes = Array.from(list.querySelectorAll('.editor-thumb'));
      if (typeof IntersectionObserver !== 'function') { boxes.forEach(draw); return; }
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        draw(entry.target);
      }), { rootMargin: '300px 0px' });
      boxes.forEach(box => observer.observe(box));
    },
    /** Bring back this slide: the version's slide goes into the presentation as ONE undo step. A changed slide takes the
        place of today's; a removed one comes back after the slide it followed then (or before the one after it, or at
        the end of the talk). Its pictures and animations come along. */
    bringBack(thenScene) {
      const thenScenes = Array.from(this.comparing.other.querySelectorAll('#stage > section.scene'));
      const name = thenScene.getAttribute('data-name');
      const nowByName = new Map(editor.modelScenes().map(scene => [scene.getAttribute('data-name'), scene]));
      const current = nowByName.get(name);
      const at = thenScenes.indexOf(thenScene);
      const before = thenScenes.slice(0, at).reverse().map(scene => nowByName.get(scene.getAttribute('data-name'))).find(Boolean);
      const after = thenScenes.slice(at + 1).map(scene => nowByName.get(scene.getAttribute('data-name'))).find(Boolean);
      editorCanvas.finishTyping();
      let scene = null;
      editor.nextLabel = ui('versions.historyBringBack');
      try {
        editor.edit(() => {
          scene = editor.model.importNode(thenScene, true);
          this.bringAlong(scene, current);
          if (current) current.replaceWith(scene);
          else this.placeSlide(scene, before, after);
          editor.changedNodes.add(scene);
        }, { render: false });
      } finally {
        editor.nextLabel = null;
      }
      editor.select(scene);
      showToast(ui('versions.broughtBack', { slide: scene.getAttribute('data-title') || name }));
      (this.comparing.broughtBack = this.comparing.broughtBack || new Set()).add(name);   // (renamed pictures or links taken out: it may still differ)
      this.renderCompare();
    },
    /** Puts a slide into the editor's stage with its banner line: after `before`, else before `after`, else at the end. */
    placeSlide(scene, before, after) {
      const model = editor.model;
      let parent = editor.modelStage(), anchor = editor.endOfSlidesMarker();
      if (before) { parent = before.parentNode; anchor = before.nextSibling; }
      else if (after) {
        parent = after.parentNode;
        anchor = after;   // (before its banner line and the white space around it)
        const isBannerOrSpace = node => node && ((node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data)) || (node.nodeType === Node.TEXT_NODE && !node.data.trim()));
        while (isBannerOrSpace(anchor.previousSibling)) anchor = anchor.previousSibling;
      }
      parent.insertBefore(model.createTextNode('\n\n  '), anchor);
      parent.insertBefore(model.createComment(' ==================== SLIDE ' + scene.getAttribute('data-name') + ' ==================== '), anchor);
      parent.insertBefore(model.createTextNode('\n  '), anchor);
      parent.insertBefore(scene, anchor);
    },
    /** What a brought-back slide needs here: its pictures and animations from the version (when they are missing or
        differ here), ids that are free here, and links only to slides that are here. */
    bringAlong(scene, current) {
      const other = this.comparing.other, thenAssets = this.comparing.assets;
      const assets = editor.modelAssets(), definitions = editor.animations();
      const block = other.getElementById('deckAnimations');
      const thenAnimations = parseJsonOr(block && block.textContent, {}) || {};
      let assetsChanged = false, animationsChanged = false;
      [scene, ...scene.querySelectorAll('*')].forEach(node => ['data-asset', 'data-asset-poster', 'data-asset-background', 'data-narration', 'data-narration-captions'].forEach(attribute => {
        const path = node.getAttribute(attribute);
        if (!path || !hasOwn(thenAssets, path) || assets[path] === thenAssets[path]) return;
        const name = hasOwn(assets, path) ? addAsset(assets, thenAssets[path], path.replace(/^img\//, '').replace(/\.[^.]+$/, '')) : path;
        assets[name] = thenAssets[path];
        node.setAttribute(attribute, name);
        assetsChanged = true;
      }));
      [scene, ...scene.querySelectorAll('[data-animation]')].forEach(node => {
        const name = node.getAttribute('data-animation');
        if (!name || !hasOwn(thenAnimations, name)) return;
        let target = name;
        for (let n = 2; hasOwn(definitions, target) && JSON.stringify(definitions[target]) !== JSON.stringify(thenAnimations[name]); n++) target = name + '-' + n;
        if (!hasOwn(definitions, target)) { definitions[target] = thenAnimations[name]; animationsChanged = true; }
        node.setAttribute('data-animation', target);
      });
      scene.querySelectorAll('[id]').forEach(node => {
        const taken = editor.model.getElementById(node.id);
        if (taken && !(current && current.contains(taken))) node.removeAttribute('id');   // (ids stay unique)
      });
      const names = new Set(editor.modelScenes().map(slide => slide.getAttribute('data-name')).concat([scene.getAttribute('data-name')]));
      [scene, ...scene.querySelectorAll('[data-goto], [data-until]')].forEach(node => ['data-goto', 'data-until'].forEach(attribute => {
        const target = node.getAttribute(attribute);
        if (target !== null && target !== '' && !names.has(target)) node.removeAttribute(attribute);
      }));
      if (assetsChanged) writeAssetsOf(editor.model, assets);
      if (animationsChanged) editor.saveAnimations(definitions);
      runSafely('data tables', () => editorTables.bringAlong([scene], other));   // its data tables and reusable blocks (round 19B)
    },
  };

  /* ---- Speakers of the chapters in the editor (round 27B; section 10 `speakers` says what the file means) ----
     The Slide tab's Speaker field: the chapter of the open slide (slides in a row with the same title) goes to a speaker,
     written as data-speaker on the chapter's first slide (and taken off its other slides). Empty: the chapter stays with the speaker
     before it. One undo step. */
  const editorSpeakers = {
    /** The slides the chapters are made of: the talk's slides (not the backup slides) in the editor's file. */
    list() { return editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup')); },
    /** The slides of `scene`'s chapter, in order. */
    chapterOf(scene) {
      const list = this.list(), key = slide => slide.getAttribute('data-title') || slide.getAttribute('data-name');
      const at = list.indexOf(scene);
      if (at < 0) return [scene];
      let from = at, to = at;
      while (from > 0 && key(list[from - 1]) === key(scene)) from--;
      while (to < list.length - 1 && key(list[to + 1]) === key(scene)) to++;
      return list.slice(from, to + 1);
    },
    /** The names in use in the file, in the order they first speak. */
    names() { return [...new Set(speakers.namesOf(this.list()).filter(Boolean))]; },
    /** The speaker in force on a slide: its chapter's own name, else the one before. */
    inForce(scene) { return speakers.namesOf(this.list())[this.list().indexOf(scene)] || ''; },
    /** The Slide tab's field (nothing for a backup slide), with the names in use to pick from. */
    fieldHtml(scene) {
      if (scene.hasAttribute('data-backup')) return '';
      const own = speakers.clean(this.chapterOf(scene)[0].getAttribute('data-speaker')), before = this.inForce(scene);
      const hint = own ? ui('editor.slideSpeakerNote') : ui('editor.slideSpeakerNote') + (before ? ' ' + ui('editor.slideSpeakerContinues', { name: before }) + '.' : '');
      return editor.field('editor.slideSpeaker', '<input data-slide-field="speaker" maxlength="60" list="editorSpeakerNames" autocomplete="off" placeholder="' + escapeHtml(before ? ui('editor.slideSpeakerContinues', { name: before }) : ui('editor.slideSpeakerNone')) + '" value="' + escapeHtml(own) + '">', hint) +
        '<datalist id="editorSpeakerNames">' + this.names().map(name => '<option value="' + escapeHtml(name) + '"></option>').join('') + '</datalist>';
    },
    /** Gives the chapter of `scene` to the speaker `text` ('' takes the name off: the chapter continues with the one before), as ONE undo step. */
    assign(scene, text) {
      const name = speakers.clean(text), chapter = this.chapterOf(scene);
      const unchanged = chapter.every((slide, at) => (at === 0 ? speakers.clean(slide.getAttribute('data-speaker')) === name : !slide.hasAttribute('data-speaker')));
      if (unchanged) { editor.renderPanel(); return; }
      editor.nextLabel = ui('speaker.historyAssign');
      try {
        editor.edit(() => chapter.forEach((slide, at) => {
          if (at === 0 && name) slide.setAttribute('data-speaker', name); else slide.removeAttribute('data-speaker');
          editor.changedNodes.add(slide);
        }), { node: chapter[0] });
      } finally { editor.nextLabel = null; }
    },
  };

  /* ---- Production cues in the editor (round 34B; `productionCues` in section 10 says what the file means) ----
     The Slide tab's Production cues field (one cue a line) writes data-cues on the open slide, and its Role field gives the speaker of
     the slide a role for the broadcast overlay (data-speaker-roles on #deck, JSON name -> role). Each change is one undo step. */
  const editorCues = {
    /** The Slide tab's fields: the cues with what is wrong in them, and the role of the speaker in force (none without one). */
    fieldHtml(scene) {
      const cues = productionCues.parse(scene.getAttribute('data-cues')), notes = [], steps = stepsOf(scene);
      cues.forEach((cue, at) => {
        cue.problems.forEach(problem => notes.push(ui('editor.slideCuesProblem', { line: at + 1, problem: ui(problem.key, { part: problem.part }) })));
        if (typeof cue.click === 'number' && cue.click > steps) notes.push(ui('editor.slideCuesClick', { line: at + 1, click: cue.click, steps }));
      });
      const name = scene.hasAttribute('data-backup') ? '' : editorSpeakers.inForce(scene);
      return editor.field('editor.slideCues', '<textarea rows="4" spellcheck="false" data-slide-field="cues" placeholder="' + escapeHtml(ui('editor.slideCuesPlaceholder')) + '">' + escapeHtml(scene.getAttribute('data-cues') || '') + '</textarea>', ui('editor.slideCuesNote')) +
        (notes.length ? '<p class="editor-note is-warning">' + notes.map(escapeHtml).join(' · ') + '</p>' : '') +
        (name ? editor.field('editor.speakerRole', '<input data-slide-field="speakerRole" maxlength="80" autocomplete="off" value="' + escapeHtml(typeof this.rolesOf()[name] === 'string' ? this.rolesOf()[name] : '') + '" placeholder="' + escapeHtml(ui('editor.speakerRolePlaceholder')) + '">', ui('editor.speakerRoleNote', { name })) : '');
    },
    /** The roles written on the editor's file: { name: role }. */
    rolesOf() {
      const roles = parseJsonOr(editor.model.getElementById('deck').getAttribute('data-speaker-roles'), null);
      return roles && typeof roles === 'object' && !Array.isArray(roles) ? roles : {};
    },
    /** Gives `scene` the cues in `text` (blank lines and doubled spaces tidied; '' takes them off), as ONE undo step. */
    assign(scene, text) {
      const value = String(text || '').split(/\r?\n/).map(line => line.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 40).join('\n').slice(0, 4000);
      if (value === (scene.getAttribute('data-cues') || '')) { editor.renderPanel(); return; }
      editor.edit(() => { if (value) scene.setAttribute('data-cues', value); else scene.removeAttribute('data-cues'); }, { node: scene });
      editor.renderPanel();   // (what is wrong in the lines is noted again)
    },
    /** Gives the speaker in force on `scene` the role `text` ('' takes it off), as ONE undo step. */
    assignRole(scene, text) {
      const name = editorSpeakers.inForce(scene), role = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      if (!name || role === (this.rolesOf()[name] || '')) { editor.renderPanel(); return; }
      editor.edit(() => {
        const roles = Object.assign({}, this.rolesOf());
        if (role) roles[name] = role; else delete roles[name];
        const deckElement = editor.model.getElementById('deck');
        if (Object.keys(roles).length) deckElement.setAttribute('data-speaker-roles', JSON.stringify(roles)); else deckElement.removeAttribute('data-speaker-roles');
      });
    },
  };

  /* ---- Talk versions in the editor (section 10 talkRoutes presents them): the Slide tab's "In versions" ticks and
     All slides › Talk versions… (a window): make, rename and delete versions, tick their slides, drag them into an order
     of their own, and see each one's planned time against its length. Each change is one undo step (data-routes on
     #deck, in the editor's snapshot). ---- */
  const editorRoutes = {
    selected: '',      // the id of the version shown in the window ('' : the full talk)
    dragName: '',      // the slide being dragged in the window
    focusAfter: '',    // selectors (a || b: the first found): what gets the keyboard after the window is drawn again
    fit: { minutes: null, rehearsed: true, shown: false, target: null, whole: false },   // Fit to a time slot (round 17B): the minutes asked (null: the version's), the rehearsal times, whether the proposal is shown, where it goes ('' new)

    deckElement() { return editor.model.getElementById('deck'); },
    /** The versions of the editor's file. */
    routes() { return talkRoutes.parse(this.deckElement()); },
    /** Writes `routes` on the model's deck (no undo step: save() makes one). Slides no longer in the file are left out. */
    write(routes) {
      const names = new Set(editor.modelScenes().map(scene => scene.getAttribute('data-name')));
      const clean = routes.map(route => Object.assign({ id: route.id, name: route.name, slides: route.slides.filter((name, at) => names.has(name) && route.slides.indexOf(name) === at) },
        route.order ? { order: true } : {}, route.minutes ? { minutes: route.minutes } : {}));
      if (clean.length) this.deckElement().setAttribute('data-routes', JSON.stringify(clean)); else this.deckElement().removeAttribute('data-routes');
    },
    /** A file from before ids (inside serialize, on the copy): every version gets its id written, so it stays when a version is renamed. */
    writeIds(deckElement) {
      const raw = parseJsonOr(deckElement.getAttribute('data-routes'), null);
      if (!Array.isArray(raw)) return;
      let changed = false;
      talkRoutes.parse(deckElement).forEach(route => {   // (each version's own entry, by its place: a long name or one that differs only in case cannot take another's id)
        const entry = raw[route.source];
        if (entry && entry.id !== route.id) { entry.id = route.id; changed = true; }
      });
      if (changed) deckElement.setAttribute('data-routes', JSON.stringify(raw.map(entry => (entry && entry.id ? Object.assign({ id: entry.id }, entry) : entry))));
    },
    /** Writes `routes` as ONE undo step, named by the interface text `labelKey`. */
    save(routes, labelKey) {
      editor.nextLabel = ui(labelKey);
      try { editor.edit(() => this.write(routes)); } finally { editor.nextLabel = null; }
    },
    /** A slide got another name (inside that change's undo step): the versions follow. */
    renameSlide(oldName, name) {
      const marks = this.optionalStored();
      if (marks.includes(oldName)) this.deckElement().setAttribute('data-optional-chapters', JSON.stringify(marks.filter(other => other !== name).map(other => (other === oldName ? name : other))));   // (the chapter mark follows its first slide)
      const routes = this.routes();
      if (!routes.some(route => route.slides.includes(oldName) || route.slides.includes(name))) return;
      // (a version that still names a slide that is gone, under the name this slide now takes, does not get it by chance)
      routes.forEach(route => { route.slides = route.slides.filter(other => other !== name).map(other => (other === oldName ? name : other)); });
      this.write(routes);
    },
    /** A slide left the file (inside that change's undo step): its name leaves the versions. */
    dropMissing() {
      const routes = this.routes();
      if (routes.length) this.write(routes);
    },
    /** For Check my slides: [{ route, missing: [names not in the talk], empty }] of the versions that name slides which are
        not slides of the talk (gone, or backup slides), or that have no slide to present (empty, or all missing, backup or marked Skip). */
    problems() {
      const talkScenes = this.talkScenes(), talk = new Set(talkScenes.map(scene => scene.getAttribute('data-name')));
      const played = new Set(talkScenes.filter(scene => !scene.hasAttribute('data-skip')).map(scene => scene.getAttribute('data-name')));
      return this.routes().map(route => ({ route, missing: route.slides.filter(name => !talk.has(name)), empty: !route.slides.some(name => played.has(name)) })).filter(entry => entry.missing.length || entry.empty);
    },
    /** The slides of the talk (not the backup slides) in the editor's file. */
    talkScenes() { return editor.modelScenes().filter(scene => !scene.hasAttribute('data-backup')); },
    /** A version's slides in the order it is presented (its own order, or the file's). */
    scenesOf(route) {
      const talk = this.talkScenes(), byName = new Map(talk.map(scene => [scene.getAttribute('data-name'), scene]));
      const list = route.slides.filter((name, at) => byName.has(name) && route.slides.indexOf(name) === at).map(name => byName.get(name));
      return route.order ? list : list.sort((a, b) => talk.indexOf(a) - talk.indexOf(b));
    },
    /** A version's slides that are played (a slide marked Skip is in the list but not presented). */
    playedOf(route) { return this.scenesOf(route).filter(scene => !scene.hasAttribute('data-skip')); },
    secondsOf(scene) { return parseInt(scene.getAttribute('data-estimate'), 10) || 0; },
    /** "9:30 of 10:00 · 0:30 to spare" (or "too long"), and whether it is over. */
    timeText(seconds, minutes) {
      if (!minutes) return { text: formatMinutesSeconds(seconds), over: false };
      const left = minutes * 60 - seconds;
      return { text: formatMinutesSeconds(seconds) + ' ' + ui('route.ofPlanned', { time: formatMinutesSeconds(minutes * 60) }) + ' · ' +
        ui(left >= 0 ? 'route.spare' : 'route.over', { time: formatMinutesSeconds(Math.abs(left)) }), over: left < 0 };
    },
    /** Where a slide goes in a version with its own order: after the version's slides that come before it in the file. */
    placeFor(route, name) {
      if (!route.order) return route.slides.length;
      const order = editor.modelScenes().map(scene => scene.getAttribute('data-name'));
      const at = order.indexOf(name);
      let place = 0;
      route.slides.forEach((other, index) => { const where = order.indexOf(other); if (where >= 0 && where < at) place = index + 1; });
      return place;
    },
    /** Slide `name` in or out of version `number` (the Slide tab's ticks and the window's). */
    setSlide(number, name, on) {
      const routes = this.routes(), route = routes[number];
      if (!route || !name) return;
      route.slides = route.slides.filter(other => other !== name);
      if (on) route.slides.splice(this.placeFor(route, name), 0, name);
      this.save(routes, on ? 'route.historyAdd' : 'route.historyRemove');
    },

    /* ---- The Slide tab and the All slides tab ---- */
    /** "In versions: ☑ 10 min ☐ Workshop" and the window's button (nothing for a backup slide: it is in every version). */
    slideRowHtml(scene) {
      if (scene.hasAttribute('data-backup')) return '';
      const name = scene.getAttribute('data-name'), routes = this.routes();
      const ticks = routes.map((route, number) => '<label class="editor-check"><input type="checkbox" data-route-slide="' + number + '"' + (route.slides.includes(name) ? ' checked' : '') + '><span>' + escapeHtml(route.name) + '</span></label>').join('');
      return '<div class="editor-route-ticks"><span>' + escapeHtml(ui('route.inVersions')) + '</span>' + ticks +
        '<button data-action="talk-versions">' + escapeHtml(ui(routes.length ? 'route.manage' : 'route.make')) + '</button></div>';
    },
    /** All slides › Talk versions: each version with its slides and time, and the window's button. */
    deckSectionHtml() {
      const routes = this.routes();
      const lines = routes.map(route => {
        const list = this.playedOf(route), time = this.timeText(list.reduce((sum, scene) => sum + this.secondsOf(scene), 0), route.minutes);
        return '<li' + (time.over ? ' class="is-over"' : '') + '><b>' + escapeHtml(route.name) + '</b> · ' + escapeHtml(ui(list.length === 1 ? 'route.oneSlide' : 'route.slides', { count: list.length })) + ' · ' + escapeHtml(time.text) + '</li>';
      }).join('');
      return '<h4 data-ui="route.title"></h4>' + (lines ? '<ul class="editor-route-summary">' + lines + '</ul>' : '<p class="editor-note">' + escapeHtml(ui('route.deckNone')) + '</p>') +
        '<div class="editor-buttons"><button data-action="talk-versions">' + escapeHtml(ui(routes.length ? 'route.manage' : 'route.make')) + '</button></div>';
    },

    /* ---- Fit to a time slot (round 17B) ----
       The chapters (slides in a row with the same data-title) marked "can be left out" are kept on #deck (data-optional-chapters,
       a list of the data-name of each chapter's first slide: two chapters with the same title are two; a file from before
       holds titles, which still count and become names with the next tick). Fit proposes which of them to leave out so the full talk fits the minutes asked, using the times of
       the rehearsals (their averages) where there are any, else the planned times. It shows the cuts and the totals; Apply
       writes the slides into a talk version (a new one, or the one chosen) as ONE undo step. Nothing else changes. */
    /** What is written in data-optional-chapters: texts (the first slides' names; titles in a file from before). */
    optionalStored() {
      const list = parseJsonOr(this.deckElement().getAttribute('data-optional-chapters'), []);
      return Array.isArray(list) ? list.filter(entry => typeof entry === 'string') : [];
    },
    /** The key of a chapter in data-optional-chapters: the name of its first slide. */
    chapterKey(chapter) { return chapter.scenes[0].getAttribute('data-name'); },
    /** The keys of the chapters marked "can be left out" (a title of a file from before marks every chapter of that title). */
    optionalKeys() {
      const stored = this.optionalStored(), names = new Set(editor.modelScenes().map(scene => scene.getAttribute('data-name')));
      return new Set(this.chapters().filter(chapter => stored.includes(this.chapterKey(chapter)) || (stored.includes(chapter.title) && !names.has(chapter.title))).map(chapter => this.chapterKey(chapter)));
    },
    /** The chapters of the talk that is played: [{ title, scenes }], slides in a row with the same title together. */
    chapters() {
      const list = [];
      this.talkScenes().filter(scene => !scene.hasAttribute('data-skip')).forEach(scene => {
        const title = scene.getAttribute('data-title') || scene.getAttribute('data-name');
        const last = list[list.length - 1];
        if (last && last.title === title) last.scenes.push(scene); else list.push({ title, scenes: [scene] });
      });
      return list;
    },
    /** The seconds a slide takes in a proposal: its rehearsal average when asked and there is one, else its planned time. */
    fitSeconds(scene, averages) {
      const name = scene.getAttribute('data-name');
      return averages && hasOwn(averages, name) ? averages[name] : this.secondsOf(scene);
    },
    /** The proposal for `minutes`: { chapters: [{ title, scenes, seconds, optional, cut }], total, kept (slides), after, target, stillOver (seconds) }.
        The chapters left out are the optional ones that cover the excess with the least to spare (later chapters first when it is level). */
    fitPlan(minutes, useRehearsals, scope) {
      const averages = useRehearsals ? rehearsals.averages(rehearsals.saved()) : null;
      const optional = this.optionalKeys();
      // scope: a set of slide names (the slides of the version being updated: it can only lose slides), or null (the whole talk)
      const chapters = this.chapters().map(chapter => ({ chapter, scenes: scope ? chapter.scenes.filter(scene => scope.has(scene.getAttribute('data-name'))) : chapter.scenes })).filter(item => item.scenes.length)
        .map(({ chapter, scenes }) => ({ title: chapter.title, scenes, seconds: scenes.reduce((sum, scene) => sum + this.fitSeconds(scene, averages), 0), optional: optional.has(this.chapterKey(chapter)), cut: false }));
      const total = chapters.reduce((sum, chapter) => sum + chapter.seconds, 0), target = Math.round(minutes * 60);
      const excess = total - target;
      let stillOver = 0;
      if (excess > 0) {
        const candidates = chapters.filter(chapter => chapter.optional && chapter.seconds > 0);
        const best = new Map([[0, []]]);   // sum of seconds left out -> the chapters that make it (from the last chapter backwards: the later ones win when level)
        candidates.slice().reverse().forEach(chapter => Array.from(best.keys()).forEach(sum => { if (!best.has(sum + chapter.seconds)) best.set(sum + chapter.seconds, best.get(sum).concat([chapter])); }));
        const enough = Array.from(best.keys()).filter(sum => sum >= excess).sort((a, b) => a - b)[0];
        const cuts = enough !== undefined ? best.get(enough) : candidates;
        cuts.forEach(chapter => { chapter.cut = true; });
        stillOver = enough !== undefined ? 0 : excess - candidates.reduce((sum, chapter) => sum + chapter.seconds, 0);
      }
      const kept = chapters.filter(chapter => !chapter.cut);
      return { chapters, total, target, after: kept.reduce((sum, chapter) => sum + chapter.seconds, 0), kept: kept.reduce((list, chapter) => list.concat(chapter.scenes), []), stillOver, rehearsed: !!averages && Object.keys(averages).length > 0 };
    },
    /** The minutes asked: what was typed, else the version shown in the window, else the talk length of Check my slides. */
    fitMinutes(route) {
      if (this.fit.minutes !== null) return this.fit.minutes;
      return (route && route.minutes) || parseInt(this.deckElement().getAttribute('data-talk-minutes'), 10) || 0;
    },
    /** The id of the version Apply writes to: the one chosen, else the one shown in the window; '' is a new version. */
    fitTarget(route) { return this.fit.target !== null ? this.fit.target : (route ? route.id : ''); },
    /** The slides Fit works on: the current slides of the version it updates (it can only take slides out), or null for the whole talk
        (a new version, or "from the whole talk" ticked). */
    fitScope(target) { return target && !this.fit.whole ? new Set(this.playedOf(target).map(scene => scene.getAttribute('data-name'))) : null; },
    /** What Update changes in a version by slide name: { adds, removes } (the names of the slides that come in and go out). */
    fitChanges(target, plan) {
      const before = this.playedOf(target).map(scene => scene.getAttribute('data-name')), after = plan.kept.map(scene => scene.getAttribute('data-name'));
      return { adds: after.filter(name => !before.includes(name)), removes: before.filter(name => !after.includes(name)) };
    },
    /** The window's "Fit to a time slot" block (markup). */
    fitHtml(route) {
      const chapters = this.chapters();
      if (!chapters.length) return '';
      const minutes = this.fitMinutes(route), routes = this.routes();
      const averages = rehearsals.averages(rehearsals.saved());
      const haveRehearsed = this.talkScenes().some(scene => hasOwn(averages, scene.getAttribute('data-name')));
      const useRehearsals = this.fit.rehearsed && haveRehearsed;
      const optional = this.optionalKeys();
      const rows = chapters.map((chapter, at) => {
        const own = chapter.scenes.reduce((sum, scene) => sum + this.secondsOf(scene), 0), shown = chapter.scenes.reduce((sum, scene) => sum + this.fitSeconds(scene, useRehearsals ? averages : null), 0);
        return '<li><label class="editor-check"><input type="checkbox" data-fit-optional="' + at + '"' + (optional.has(this.chapterKey(chapter)) ? ' checked' : '') + '><span>' + escapeHtml(chapter.title) + '</span></label>' +
          '<small>' + formatMinutesSeconds(shown) + (useRehearsals && shown !== own ? ' ' + escapeHtml(ui('fit.planned', { time: formatMinutesSeconds(own) })) : '') + '</small></li>';
      }).join('');
      let html = '<fieldset class="editor-fit"><legend>' + escapeHtml(ui('fit.title')) + '</legend><p class="editor-note">' + escapeHtml(ui('fit.intro')) + '</p>' +
        '<div class="editor-fit-head"><label class="editor-field"><span>' + escapeHtml(ui('fit.minutes')) + '</span><input type="number" min="1" max="600" step="1" data-fit-field="minutes" value="' + (minutes || '') + '"></label>' +
        (haveRehearsed ? '<label class="editor-check"><input type="checkbox" data-fit-field="rehearsed"' + (useRehearsals ? ' checked' : '') + '><span>' + escapeHtml(ui('fit.useRehearsals')) + '</span></label>' : '') + '</div>' +
        '<p class="editor-note">' + escapeHtml(ui('fit.optionalNote')) + '</p><ul class="editor-fit-chapters">' + rows + '</ul>' +
        '<div class="editor-buttons"><button type="button" data-fit-act="propose"' + (minutes > 0 ? '' : ' disabled') + '>' + escapeHtml(ui('fit.propose')) + '</button></div>';
      if (this.fit.shown && minutes > 0) {
        const target = routes.find(other => other.id === this.fitTarget(route)) || null;
        const plan = this.fitPlan(minutes, useRehearsals, this.fitScope(target)), cuts = plan.chapters.filter(chapter => chapter.cut);
        const spare = plan.target - plan.after;
        const changes = target ? this.fitChanges(target, plan) : null;
        const options = '<option value="">' + escapeHtml(ui('fit.newVersion')) + '</option>' + routes.map(other => '<option value="' + escapeHtml(other.id) + '"' + (target && other.id === target.id ? ' selected' : '') + '>' + escapeHtml(other.name) + '</option>').join('');
        html += '<div class="editor-fit-result" role="status"><p class="editor-fit-total' + (plan.after > plan.target ? ' is-over' : '') + '"><b>' + escapeHtml(ui('fit.total', { from: formatMinutesSeconds(plan.total), to: formatMinutesSeconds(plan.after), target: formatMinutesSeconds(plan.target) })) + '</b> · ' +
          escapeHtml(plan.after > plan.target ? ui('route.over', { time: formatMinutesSeconds(plan.after - plan.target) }) : ui('route.spare', { time: formatMinutesSeconds(spare) })) + '</p>' +
          (cuts.length ? '<ul class="editor-fit-cuts">' + cuts.map(chapter => '<li>' + escapeHtml(ui('fit.cut', { title: chapter.title, time: formatMinutesSeconds(chapter.seconds) })) + '</li>').join('') + '</ul>' : '<p class="editor-note">' + escapeHtml(ui(plan.total <= plan.target ? 'fit.fitsAlready' : 'fit.nothingToCut')) + '</p>') +
          (plan.stillOver > 0 ? '<p class="editor-note is-warn">' + escapeHtml(ui('fit.stillOver', { time: formatMinutesSeconds(plan.stillOver) })) + '</p>' : '') +
          (target ? '<p class="editor-note">' + escapeHtml(ui('fit.changes', { name: target.name, from: this.playedOf(target).length, to: plan.kept.length })) + '</p>' +
            '<label class="editor-check"><input type="checkbox" data-fit-field="whole"' + (this.fit.whole ? ' checked' : '') + '><span>' + escapeHtml(ui('fit.fromWhole')) + '</span></label>' +
            '<ul class="editor-fit-changes">' + (changes.adds.length ? '<li class="is-add">' + escapeHtml(ui('fit.adds', { names: changes.adds.join(', ') })) + '</li>' : '') + (changes.removes.length ? '<li class="is-remove">' + escapeHtml(ui('fit.removes', { names: changes.removes.join(', ') })) + '</li>' : '') +
            (changes.adds.length || changes.removes.length ? '' : '<li>' + escapeHtml(ui('fit.noChanges')) + '</li>') + '</ul>' : '') +
          '<div class="editor-buttons"><label class="editor-field"><span>' + escapeHtml(ui('fit.applyTo')) + '</span><select data-fit-field="target">' + options + '</select></label>' +
          '<button type="button" class="is-primary" data-fit-act="apply">' + escapeHtml(ui(target ? 'fit.update' : 'fit.create')) + '</button></div></div>';
      }
      return html + '</fieldset>';
    },
    /** A click in the Fit block: Propose, or Apply. True when it was one. */
    onFitClick(event) {
      const act = event.target.closest('[data-fit-act]');
      if (!act) return false;
      if (act.dataset.fitAct === 'propose') { this.fit.shown = true; this.focusAfter = '[data-fit-act="apply"] || [data-fit-act="propose"]'; this.render(); }
      else if (act.dataset.fitAct === 'apply') this.applyFit();
      return true;
    },
    /** A change in the Fit block: the minutes, the rehearsal times, where it goes, or a chapter's "can be left out". True when it was one. */
    onFitChange(event) {
      const input = event.target;
      if (input.matches('[data-fit-optional]')) {
        const chapter = this.chapters()[Number(input.getAttribute('data-fit-optional'))];
        if (!chapter) return true;
        const key = this.chapterKey(chapter), keys = this.optionalKeys();
        const kept = this.optionalStored().filter(entry => !this.chapters().some(other => other.title === entry || this.chapterKey(other) === entry) && editor.modelScenes().some(scene => scene.getAttribute('data-name') === entry));   // (a mark of a slide that is skipped now stays)
        if (input.checked) keys.add(key); else keys.delete(key);
        const titles = kept.concat(Array.from(keys));
        editor.nextLabel = ui('fit.historyMarks');
        try {
          editor.edit(() => { if (titles.length) this.deckElement().setAttribute('data-optional-chapters', JSON.stringify(titles)); else this.deckElement().removeAttribute('data-optional-chapters'); });
        } finally { editor.nextLabel = null; }
        return true;
      }
      if (!input.matches('[data-fit-field]')) return false;
      const field = input.dataset.fitField;
      if (field === 'minutes') this.fit.minutes = clamp(Math.round(Number(input.value) || 0), 0, 600);
      else if (field === 'rehearsed') this.fit.rehearsed = input.checked;
      else if (field === 'whole') this.fit.whole = input.checked;
      else if (field === 'target') this.fit.target = input.value;
      this.render();
      return true;
    },
    /** Apply: the proposed slides into the chosen talk version, or a new one named after the minutes (ONE undo step). */
    applyFit() {
      const { route } = this.current();
      const minutes = this.fitMinutes(route);
      if (!(minutes > 0)) return;
      const averages = rehearsals.averages(rehearsals.saved());
      const routes = this.routes();
      let target = routes.find(other => other.id === this.fitTarget(route)) || null;
      const plan = this.fitPlan(minutes, this.fit.rehearsed && this.talkScenes().some(scene => hasOwn(averages, scene.getAttribute('data-name'))), this.fitScope(target));
      if (!plan.kept.length) return;
      const names = plan.kept.map(scene => scene.getAttribute('data-name'));
      if (target && target.order) {   // a version with an order of its own keeps it: its slides stay in their places, new ones go where they fall in the file
        const kept = new Set(names), list = target.slides.filter((name, at) => kept.has(name) && target.slides.indexOf(name) === at);
        names.filter(name => !list.includes(name)).forEach(name => list.splice(this.placeFor({ order: true, slides: list }, name), 0, name));
        Object.assign(target, { slides: list, minutes });
      } else if (target) Object.assign(target, { slides: names, order: false, minutes });
      else {
        let name = ui('fit.newName', { minutes }), count = 1;
        while (routes.some(other => other.name.toLowerCase() === name.toLowerCase())) name = ui('fit.newNameAgain', { minutes, number: ++count });
        target = { id: talkRoutes.makeId(name, new Set(routes.map(other => other.id.toLowerCase()))), name, slides: names, order: false, minutes };
        routes.push(target);
      }
      this.selected = target.id;
      this.fit.target = target.id;
      this.fit.shown = false;
      this.save(routes, 'fit.historyApply');
      showToast(ui('fit.applied', { name: target.name, count: names.length, time: formatMinutesSeconds(plan.after) }));
    },

    /* ---- Compare… (round 23B): two versions side by side, read only ---- */
    compare: { on: false, a: '', b: '' },   // the comparison in the window: shown or not, and the two versions (id; '' is the full talk)
    /** The slides a version presents ('' : the full talk) in its order; a slide marked Skip is not presented. */
    compareScenes(id) {
      const route = this.routes().find(other => other.id === id);
      return (route ? this.scenesOf(route) : this.talkScenes()).filter(scene => !scene.hasAttribute('data-skip'));
    },
    /** What two lists of slides share: { both: [{ scene, a, b, moved }], onlyA, onlyB } (a, b: the place in each, from 1).
        `moved`: not in the longest run of shared slides that both present in the same order. */
    compareLists(listA, listB) {
      const nameOf = scene => scene.getAttribute('data-name');
      const namesA = new Set(listA.map(nameOf)), namesB = new Set(listB.map(nameOf));
      const sharedA = listA.filter(scene => namesB.has(nameOf(scene))), sharedB = listB.filter(scene => namesA.has(nameOf(scene)));
      const rows = sharedA.length + 1, columns = sharedB.length + 1;
      const table = Array.from({ length: rows }, () => new Array(columns).fill(0));
      for (let i = sharedA.length - 1; i >= 0; i--) for (let j = sharedB.length - 1; j >= 0; j--) {
        table[i][j] = nameOf(sharedA[i]) === nameOf(sharedB[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
      }
      const keep = new Set();
      for (let i = 0, j = 0; i < sharedA.length && j < sharedB.length;) {
        if (nameOf(sharedA[i]) === nameOf(sharedB[j])) { keep.add(nameOf(sharedA[i])); i++; j++; }
        else if (table[i + 1][j] >= table[i][j + 1]) i++;
        else j++;
      }
      return {
        both: sharedA.map(scene => ({ scene, a: listA.indexOf(scene) + 1, b: listB.findIndex(other => nameOf(other) === nameOf(scene)) + 1, moved: !keep.has(nameOf(scene)) })),
        onlyA: listA.filter(scene => !namesB.has(nameOf(scene))),
        onlyB: listB.filter(scene => !namesA.has(nameOf(scene))),
      };
    },
    compareSeconds(list) { return list.reduce((sum, scene) => sum + this.secondsOf(scene), 0); },
    /** The comparison block under the versions: two pickers, the times, then the slides in groups. */
    compareHtml() {
      if (!this.compare.on) return '';
      const routes = this.routes();
      if (this.compare.a && !routes.some(route => route.id === this.compare.a)) this.compare.a = '';
      if (this.compare.b && !routes.some(route => route.id === this.compare.b)) this.compare.b = routes.length ? routes[0].id : '';
      const label = id => (id ? (routes.find(route => route.id === id) || { name: '' }).name : ui('route.fullTalk'));
      const options = chosen => [''].concat(routes.map(route => route.id)).map(id => '<option value="' + escapeHtml(id) + '"' + (id === chosen ? ' selected' : '') + '>' + escapeHtml(label(id)) + '</option>').join('');
      const listA = this.compareScenes(this.compare.a), listB = this.compareScenes(this.compare.b);
      const secondsA = this.compareSeconds(listA), secondsB = this.compareSeconds(listB), gap = secondsB - secondsA;
      const { both, onlyA, onlyB } = this.compareLists(listA, listB);
      const sameOrder = both.filter(row => !row.moved), moved = both.filter(row => row.moved);
      const slideButton = (scene, a, b, isMoved) => '<li' + (isMoved ? ' class="is-moved"' : '') + '><button type="button" data-compare-go="' + escapeHtml(scene.getAttribute('data-name')) + '" title="' + escapeHtml(ui('route.compareGo')) + '"><span>' + escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) +
        '</span><span>' + (a ? 'A ' + a : '–') + '</span><span>' + (b ? 'B ' + b : '–') + '</span></button></li>';
      const group = (labelText, rows) => rows.length ? '<div class="editor-compare-group"><h5>' + escapeHtml(labelText) + '</h5><ul class="editor-compare-list">' + rows.join('') + '</ul></div>' : '';
      const same = this.compare.a === this.compare.b;
      return '<section class="editor-compare" aria-label="' + escapeHtml(ui('route.compareTitle')) + '"><h4>' + escapeHtml(ui('route.compareTitle')) + '</h4>' +
        '<div class="editor-compare-pick"><label><span>' + escapeHtml(ui('route.compareA')) + '</span><select data-compare-pick="a">' + options(this.compare.a) + '</select></label>' +
        '<label><span>' + escapeHtml(ui('route.compareB')) + '</span><select data-compare-pick="b">' + options(this.compare.b) + '</select></label>' +
        '<button type="button" data-route-act="compare-close">' + escapeHtml(ui('route.compareClose')) + '</button></div>' +
        (same ? '<p class="editor-note is-warning">' + escapeHtml(ui('route.compareSameVersion')) + '</p>' : '') +
        '<p class="editor-compare-times"><span>A · ' + escapeHtml(ui('route.compareSummary', { name: label(this.compare.a), count: listA.length, time: formatMinutesSeconds(secondsA) })) + '</span>' +
        '<span>B · ' + escapeHtml(ui('route.compareSummary', { name: label(this.compare.b), count: listB.length, time: formatMinutesSeconds(secondsB) })) + '</span>' +
        '<b>' + escapeHtml(ui(gap > 0 ? 'route.compareDiffLonger' : gap < 0 ? 'route.compareDiffShorter' : 'route.compareDiffSame', { time: formatMinutesSeconds(Math.abs(gap)) })) + '</b></p>' +
        (!onlyA.length && !onlyB.length && !moved.length ? '<p class="editor-note is-tip">' + escapeHtml(ui('route.compareIdentical')) + '</p>' : '') +
        '<div class="editor-compare-cols" aria-hidden="true"><span>' + escapeHtml(ui('route.compareHead')) + '</span><span>A</span><span>B</span></div>' +
        group(ui('route.compareSame', { count: sameOrder.length }), sameOrder.map(row => slideButton(row.scene, row.a, row.b, false))) +
        group(ui('route.compareMoved', { count: moved.length }), moved.map(row => slideButton(row.scene, row.a, row.b, true))) +
        group(ui('route.compareOnlyA', { count: onlyA.length, time: formatMinutesSeconds(this.compareSeconds(onlyA)) }), onlyA.map(scene => slideButton(scene, listA.indexOf(scene) + 1, 0, false))) +
        group(ui('route.compareOnlyB', { count: onlyB.length, time: formatMinutesSeconds(this.compareSeconds(onlyB)) }), onlyB.map(scene => slideButton(scene, 0, listB.indexOf(scene) + 1, false))) + '</section>';
    },
    /** Clicks of the comparison: open or close it, or go to a slide (the window closes, the slide opens). */
    onCompareClick(event) {
      const act = event.target.closest('[data-route-act="compare"], [data-route-act="compare-close"]'), go = event.target.closest('[data-compare-go]');
      if (act && act.dataset.routeAct === 'compare') {
        const routes = this.routes();
        this.compare = { on: true, a: '', b: (routes.find(route => route.id === this.selected) || routes[0] || { id: '' }).id };
        this.focusAfter = '[data-compare-pick="a"]';
        this.render();
        return true;
      }
      if (act) { this.compare.on = false; this.focusAfter = '[data-route-act="compare"]'; this.render(); return true; }
      if (go) {
        const scene = editor.modelScenes().find(other => other.getAttribute('data-name') === go.dataset.compareGo);
        if (scene) { editor.closeDialog(); editor.select(scene); }
        return true;
      }
      return false;
    },
    /** A version picked in one of the two lists. */
    onCompareChange(event) {
      const pick = event.target.closest && event.target.closest('[data-compare-pick]');
      if (!pick) return false;
      this.compare[pick.dataset.comparePick] = pick.value;
      this.focusAfter = '[data-compare-pick="' + pick.dataset.comparePick + '"]';
      this.render();
      return true;
    },

    /* ---- The window ---- */
    isOpen() { return !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && !!editor.element.querySelector('.editor-dialog .editor-routes'); },
    open() {
      editor.openDialog(ui('route.title'), { done: true });
      this.render();
    },
    /** Draws the window: a tab per version (the full talk first), then the chosen version's name, length and slides. */
    render() {
      const grid = editor.element.querySelector('.editor-dialog .editor-template-grid');
      const routes = this.routes();
      const number = routes.findIndex(route => route.id === this.selected);
      if (number < 0) this.selected = '';
      const route = routes[number] || null;
      const talk = this.talkScenes();
      const sum = list => list.reduce((total, scene) => total + this.secondsOf(scene), 0);
      const tab = (id, label, list, minutes) => {
        list = id ? list.filter(scene => !scene.hasAttribute('data-skip')) : list;   // (a version counts what is played; the full talk counts its slides, as the counter does)
        const time = this.timeText(sum(list.filter(scene => !scene.hasAttribute('data-skip'))), minutes);
        return '<button type="button" role="tab" data-route-pick="' + escapeHtml(id) + '" aria-selected="' + (id === this.selected) + '"' + (time.over ? ' class="is-over"' : '') + '><b>' + escapeHtml(label) + '</b><small>' +
          escapeHtml(ui(list.length === 1 ? 'route.oneSlide' : 'route.slides', { count: list.length }) + ' · ' + time.text) + '</small></button>';
      };
      let html = '<p class="editor-note">' + escapeHtml(ui('route.windowNote')) + '</p><div class="editor-route-tabs" role="tablist">' +
        tab('', ui('route.fullTalk'), talk, parseInt(this.deckElement().getAttribute('data-talk-minutes'), 10) || 0) +
        routes.map(other => tab(other.id, other.name, this.scenesOf(other), other.minutes)).join('') +
        '<button type="button" data-route-act="new">' + escapeHtml(ui('route.newVersion')) + '</button>' +
        (routes.length ? '<button type="button" data-route-act="compare" title="' + escapeHtml(ui('route.compareTooltip')) + '">' + escapeHtml(ui('route.compare')) + '</button>' : '') + '</div>';
      if (!route) html += '<p class="editor-note is-tip">' + escapeHtml(ui('route.fullNote')) + '</p>';
      else {
        const inRoute = this.scenesOf(route), out = talk.filter(scene => !inRoute.includes(scene));
        const row = (scene, at) => {
          const name = scene.getAttribute('data-name'), on = at >= 0;
          return '<li class="editor-route-slide' + (on ? '' : ' is-out') + '" data-name="' + escapeHtml(name) + '"' + (on ? ' draggable="true"' : '') + '>' +
            (on ? '<span class="editor-route-grip" aria-hidden="true">⠿</span>' : '<span class="editor-route-grip"></span>') +
            '<label><input type="checkbox" data-route-tick' + (on ? ' checked' : '') + '><b>' + (on ? at + 1 : '–') + '</b><span>' + escapeHtml(scene.getAttribute('data-title') || name) + '</span></label>' +
            '<small>' + formatMinutesSeconds(this.secondsOf(scene)) + '</small>' +
            (on ? '<button type="button" data-route-move="-1" title="' + escapeHtml(ui('route.earlier')) + '" aria-label="' + escapeHtml(ui('route.earlier')) + '"' + (at === 0 ? ' disabled' : '') + '>↑</button>' +
              '<button type="button" data-route-move="1" title="' + escapeHtml(ui('route.later')) + '" aria-label="' + escapeHtml(ui('route.later')) + '"' + (at === inRoute.length - 1 ? ' disabled' : '') + '>↓</button>' : '') + '</li>';
        };
        const time = this.timeText(sum(inRoute.filter(scene => !scene.hasAttribute('data-skip'))), route.minutes);
        html += '<div class="editor-route-head">' +
          '<label class="editor-field"><span>' + escapeHtml(ui('route.name')) + '</span><input data-route-field="name" maxlength="60" value="' + escapeHtml(route.name) + '"></label>' +
          '<label class="editor-field"><span>' + escapeHtml(ui('route.minutes')) + '</span><input type="number" min="0" max="600" step="1" data-route-field="minutes" value="' + (route.minutes || '') + '"></label>' +
          '<span class="editor-route-total' + (time.over ? ' is-over' : '') + '">' + escapeHtml(time.text) + '</span>' +
          '<span class="editor-buttons">' + (route.order ? '<button type="button" data-route-act="file-order">' + escapeHtml(ui('route.fileOrder')) + '</button>' : '') +
          '<button type="button" data-route-act="delete">' + escapeHtml(ui('route.delete')) + '</button></span></div>' +
          '<p class="editor-note is-tip">' + escapeHtml(ui('route.dragHint')) + '</p>' +
          '<ol class="editor-route-slides">' + inRoute.map(row).join('') +
          (out.length ? '<li class="editor-route-heading">' + escapeHtml(ui('route.leftOutHeading')) + '</li>' + out.map(scene => row(scene, -1)).join('') : '') + '</ol>';
      }
      html += this.compareHtml();   // Compare… (round 23B)
      html += this.fitHtml(route);   // Fit to a time slot (round 17B)
      const box = document.createElement('div');
      box.className = 'editor-routes';
      box.innerHTML = html;
      box.addEventListener('click', event => runSafely('talk versions', () => this.onClick(event)));
      box.addEventListener('change', event => runSafely('talk versions', () => this.onChange(event)));
      box.addEventListener('keydown', event => { if (event.key === 'Enter' && event.target.matches('[data-route-field], [data-fit-field="minutes"]')) event.target.blur(); });   // (Enter puts the name in)
      ['dragstart', 'dragover', 'dragleave', 'drop', 'dragend'].forEach(type => box.addEventListener(type, event => this.onDrag(event)));
      grid.replaceChildren(box);
      const focus = this.focusAfter && this.focusAfter.split(' || ').map(selector => box.querySelector(selector)).find(Boolean);   // (the first of these that is there)
      this.focusAfter = '';
      if (focus) focus.focus({ preventScroll: false });
    },
    /** The version shown in the window, with what changed in it. */
    current() {
      const routes = this.routes();
      return { routes, route: routes.find(route => route.id === this.selected) || null, number: routes.findIndex(route => route.id === this.selected) };
    },
    onClick(event) {
      if (this.onFitClick(event) || this.onCompareClick(event)) return;
      const pick = event.target.closest('[data-route-pick]');
      if (pick) { this.selected = pick.getAttribute('data-route-pick'); this.focusAfter = '[aria-selected="true"]'; this.render(); return; }
      const act = event.target.closest('[data-route-act]'), move = event.target.closest('[data-route-move]');
      const { routes, route } = this.current();
      if (act && act.dataset.routeAct === 'new') {   // a new version: every slide of the full talk, to take out what does not fit
        let name = '';
        for (let count = routes.length + 1; !name || routes.some(other => other.name.toLowerCase() === name.toLowerCase()); count++) name = ui('route.newName', { number: count });
        const id = talkRoutes.makeId(name, new Set(routes.map(other => other.id.toLowerCase())));
        routes.push({ id, name, slides: this.talkScenes().filter(scene => !scene.hasAttribute('data-skip')).map(scene => scene.getAttribute('data-name')), order: false, minutes: 0 });
        this.selected = id;
        this.focusAfter = '[data-route-field="name"]';
        this.save(routes, 'route.historyNew');
        const field = editor.element.querySelector('.editor-routes [data-route-field="name"]');
        if (field) field.select();
        return;
      }
      if (!route) return;
      if (act && act.dataset.routeAct === 'delete') {
        if (!askToConfirm(ui('route.confirmDelete', { name: route.name }))) return;
        this.selected = '';
        this.save(routes.filter(other => other !== route), 'route.historyDelete');
      } else if (act && act.dataset.routeAct === 'file-order') {
        route.order = false;
        this.save(routes, 'route.historyFileOrder');
      } else if (move) {
        const name = move.closest('[data-name]').getAttribute('data-name');
        this.focusAfter = '[data-name="' + CSS.escape(name) + '"] [data-route-move="' + move.getAttribute('data-route-move') + '"]:not([disabled]) || [data-name="' + CSS.escape(name) + '"] [data-route-tick]';   // (the keyboard stays on the slide)
        this.moveSlide(routes, route, name, Number(move.getAttribute('data-route-move')));
      }
    },
    /** Moves a slide of the version `by` places (-1 earlier, 1 later) or before/after another (drag): its own order from now. */
    moveSlide(routes, route, name, by, beside, after) {
      const names = this.scenesOf(route).map(scene => scene.getAttribute('data-name'));
      const from = names.indexOf(name);
      if (from < 0) return;
      names.splice(from, 1);
      let to = beside ? names.indexOf(beside) + (after ? 1 : 0) : from + by;
      if (beside && names.indexOf(beside) < 0) return;
      to = clamp(to, 0, names.length);
      names.splice(to, 0, name);
      route.slides = names;
      route.order = true;
      this.save(routes, 'route.historyOrder');
    },
    onChange(event) {
      if (this.onFitChange(event) || this.onCompareChange(event)) return;
      const input = event.target;
      const { routes, route, number } = this.current();
      if (!route) return;
      if (input.matches('[data-route-tick]')) {
        const name = input.closest('[data-name]').getAttribute('data-name');
        this.focusAfter = '[data-name="' + CSS.escape(name) + '"] [data-route-tick]';
        this.setSlide(number, name, input.checked);
      } else if (input.dataset.routeField === 'name') {
        const name = input.value.trim().slice(0, 60);
        if (name === route.name) return;
        if (!name || routes.some(other => other !== route && other.name.toLowerCase() === name.toLowerCase())) { showToast(ui(name ? 'route.nameTaken' : 'route.nameEmpty')); this.render(); return; }
        route.name = name;   // (its id stays: the window, the address and the other window still mean it)
        this.save(routes, 'route.historyRename');
      } else if (input.dataset.routeField === 'minutes') {
        route.minutes = clamp(Math.round(Number(input.value) || 0), 0, 600);
        this.save(routes, 'route.historyMinutes');
      }
    },
    /** Dragging a slide of the version before or after another one of it. */
    onDrag(event) {
      const row = event.target.closest && event.target.closest('.editor-route-slide:not(.is-out)');
      const box = event.currentTarget;
      const clearMarks = () => box.querySelectorAll('.is-drop-before, .is-drop-after').forEach(other => other.classList.remove('is-drop-before', 'is-drop-after'));
      if (event.type === 'dragstart') {
        if (!row) return;
        this.dragName = row.getAttribute('data-name');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', this.dragName);
        row.classList.add('is-dragging');
      } else if (event.type === 'dragover') {
        if (!row || !this.dragName) return;
        event.preventDefault();
        const rect = row.getBoundingClientRect(), after = event.clientY > rect.top + rect.height / 2;
        clearMarks();
        row.classList.add(after ? 'is-drop-after' : 'is-drop-before');
      } else if (event.type === 'dragleave') {
        if (row && !row.contains(event.relatedTarget)) row.classList.remove('is-drop-before', 'is-drop-after');
      } else if (event.type === 'drop') {
        event.preventDefault();
        const name = this.dragName;
        this.dragName = '';
        if (!row || !name || row.getAttribute('data-name') === name) { clearMarks(); return; }
        const after = row.classList.contains('is-drop-after');
        const { routes, route } = this.current();
        if (route) this.moveSlide(routes, route, name, 0, row.getAttribute('data-name'), after);
      } else if (event.type === 'dragend') {
        this.dragName = '';
        clearMarks();
        box.querySelectorAll('.is-dragging').forEach(other => other.classList.remove('is-dragging'));
      }
    },
  };

  /** The editor's Rehearsals… (Slide menu): the Rehearsals view (section 10 rehearsals) in the editor's window, where
      "Use my average times as the plan" writes each slide's planned time (one undo step). */
  function openRehearsalsInEditor() {
    const dialog = editor.openDialog(ui('rehearse.title'), { done: true });
    const grid = dialog.querySelector('.editor-template-grid');
    grid.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'rehearsal-view';
    grid.appendChild(box);
    rehearsals.renderView(box, true);
  }

  /** This file's place in its line of saves (Earlier versions): the stamp of the editor's save that wrote it, else its fingerprint. */
  function fileLineage() { return deck.getAttribute('data-saved-at') || 'print:' + fileFingerprint(); }
  /** A short fingerprint of this file as it was opened, so a draft is only offered for the same file version. */
  function fileFingerprint() {
    if (!fileFingerprint.value) fileFingerprint.value = textFingerprint(ORIGINAL_HTML);
    return fileFingerprint.value;
  }
  /** A short fingerprint of a text: its length and an FNV-1a hash over every character (any change gives another value). */
  function textFingerprint(text) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 0x01000193) >>> 0; }
    return text.length + ':' + hash.toString(36);
  }

  /** A page's HTML without the white space before </body> (a parsed file has it; the page read at start-up does not yet). */
  function pageText(html) {
    return html.replace(/\s+(<\/body>\s*<\/html>\s*)$/, '$1');
  }

  /** The name of this HTML file, e.g. "my-talk.html". */
  function currentFileName() {
    const name = decodeURIComponent(location.pathname.split('/').pop() || '');
    return /\.html?$/i.test(name) ? name : CONFIG.copyFileName;
  }

  /** "Animation slide": a slide with its own script; its layout is locked in the editor. */
  /** A menu or pop-up list placed on the screen: when it would reach below the window it moves up, and when it is
      taller than the window it gets the window's height and scrolls (the mouse wheel, or the arrow keys), so every
      item can be reached. Called by every menu after it is placed (menu bar, right-click, + Insert, History, easing).
      anchored: a menu that hangs from a button (menu bar, + Insert, History) keeps its place under it and only gets
      shorter, so it never covers the bar it belongs to. */
  function fitMenuOnScreen(menu, anchored) {
    if (!menu || menu.hidden) return;
    menu.style.maxHeight = '';
    if (anchored) {
      const below = window.innerHeight - Math.max(0, menu.getBoundingClientRect().top) - 8;
      if (menu.getBoundingClientRect().height > below) { menu.style.boxSizing = 'border-box'; menu.style.maxHeight = Math.max(120, below) + 'px'; }
      return;
    }
    const room = window.innerHeight - 16;
    if (menu.getBoundingClientRect().height > room) { menu.style.boxSizing = 'border-box'; menu.style.maxHeight = room + 'px'; }   // (its padding and edge counted in)
    const box = menu.getBoundingClientRect();
    if (box.bottom > window.innerHeight - 8) menu.style.top = Math.max(8, window.innerHeight - 8 - box.height) + 'px';
    if (box.top < 8) menu.style.top = '8px';
  }
  /** All slides › Fonts: the choices for every title (data-font-headings) and all running text (data-font-text) on the
      deck; css/05 gives the slides that font ('' = as the theme has it). */
  const DECK_FONTS = [['', 'editor.fontAsDesigned'], ['display', 'editor.fontDisplay'], ['body', 'editor.fontBody'], ['mono', 'editor.fontMono'], ['serif', 'editor.fontSerif'], ['system', 'editor.fontSystem']];
  function isScriptedSlide(scene) { return !!scene && hasOwn(slideBehaviours, scene.getAttribute('data-name')); }

  /** A slide name from words: the letters and digits of any alphabet in small letters, accents dropped ("Überblick" gives
      "uberblick"), one dash between words; '' when nothing is left. */
  function slugOf(text) {
    return String(text || '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  }

  /** A slide name that is not used yet, from `base` ("results", "results-2", ...). */
  function freeSlideName(base, model) {
    const clean = slugOf(String(base || '').replace(/^template-/, '')) || 'slide';
    const used = new Set(Array.from(model.querySelectorAll('#stage section.scene')).map(scene => scene.getAttribute('data-name')));
    let name = clean;
    for (let n = 2; used.has(name); n++) name = clean + '-' + n;
    return name;
  }

  /** "1:30" for the time fields. */
  function secondsToField(seconds) { return formatMinutesSeconds(Math.max(0, Number(seconds) || 0)); }

  const editor = {
    element: null,
    model: null,              // the document being edited
    selected: null,           // the model <section> on the canvas
    dirty: false,             // changes that are not in the file yet
    history: [],              // snapshots for undo
    future: [],               // snapshots for redo
    htmlCache: new WeakMap(), // node -> its HTML, so a snapshot only serialises what changed
    changedNodes: new WeakSet(),
    draftTimer: null,
    draftWrites: 0,           // draft writes still running (see flushDraft)
    fileHandle: null,         // the file Save writes into (Chrome / Edge)
    panelTab: 'slide',

    isOpen() { return !!this.element && !this.element.hidden; },
    modelStage() { return this.model.getElementById('stage'); },
    modelScenes() { return Array.from(this.modelStage().querySelectorAll(':scope > section.scene')); },
    templateScenes() {
      const block = this.model.getElementById('slideTemplates');
      return block ? Array.from(block.content.querySelectorAll('section.scene')) : [];
    },
    modelAssets() { return readAssetsOf(this.model); },
    animations() {
      const block = this.model.getElementById('deckAnimations');
      const data = parseJsonOr(block && block.textContent, {});
      return data && typeof data === 'object' ? data : {};
    },
    /** Your own text styles (the TEXT STYLES block): { key: { name, values } }. */
    textStyles() {
      const block = this.model.getElementById('deckTextStyles');
      const data = parseJsonOr(block && block.textContent, {});
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    },
    saveTextStyles(styles) {
      let block = this.model.getElementById('deckTextStyles');
      const animations = this.model.getElementById('deckAnimations');
      if (!block && animations) {   // a file from before v55: the block goes right after the ANIMATIONS block
        block = this.model.createElement('script');
        block.setAttribute('type', 'application/json');
        block.id = 'deckTextStyles';
        animations.after(this.model.createTextNode('\n'), block);
      }
      if (block) block.textContent = '\n' + JSON.stringify(styles, null, 2) + '\n';
    },
    saveAnimations(definitions) {
      let block = this.model.getElementById('deckAnimations');
      if (!block) return;
      block.textContent = '\n' + JSON.stringify(definitions, null, 2) + '\n';
    },

    /* ---- Opening and closing ---- */
    async open(sceneName) {
      if (sync.isAudience) return;
      if (deck.hasAttribute('data-preview-copy')) { showToast(ui('editor.previewCopy')); return; }   // "Play from here" tab
      if (peerWindow() || boothMode.on || narratedPlay.on) { showToast(ui('editor.notWhilePresenting')); return; }
      if (window.top !== window) showToast(ui('editor.embeddedNote'));
      closePresenterView();
      settingsPanel.close();
      if (!this.isOpen()) this.titleBefore = document.title;
      if (!this.isOpen()) this.returnFocus = focusReturn.take(this.element);   // (Close gives the keyboard back to it)
      boothMode.stop();
      if (!this.model || this.modelLoading) await (this.modelLoading || (this.modelLoading = this.loadModel().finally(() => { this.modelLoading = null; })));   // (a second E press waits for the same question)
      this.takeBrowserSettings();
      // the file as it was opened (with this browser's settings written in): a draft is only kept when the work differs from it
      if (this.cleanHtml === undefined && !this.dirty) this.cleanHtml = this.serialize();
      if (this.cleanHtml !== undefined) editorVersions.keepWhenOpened(this.cleanHtml);   // Earlier versions: "When you opened it"
      if (!this.element) this.build();
      this.element.hidden = false;
      deck.classList.add('is-editing');
      runSafely('form view', () => editorForm.onOpen());   // a phone opens in the form view (section 20g)
      const wanted = this.modelScenes().find(scene => scene.getAttribute('data-name') === (sceneName || (currentScene() && currentScene().dataset.name)));
      this.select(wanted || this.modelScenes()[0], true);   // (drawn once below, after the code tab has the file's CSS)
      editorCode.onOpen();   // the page shows the file's own CSS as the editor has it (section 20e)
      this.renderAll();
      runSafely('tour', () => editorTour.start());   // the first time in this browser: a short guided tour (section 20c)
    },
    close() {
      if (!this.element) return;
      editorTour.end(false);   // (a tour left half-way starts again next time)
      this.escapeAt = 0;
      this.closeDialog();
      if (editorCommands.spell) editorCommands.stopSpelling();
      editorCommands.closeMenu();
      editorMotion.setDrawing(false);
      editorCode.onClose();
      editorCanvas.finishTyping();
      this.flushDraft();
      this.element.hidden = true;
      deck.classList.remove('is-editing');
      focusReturn.restore(this.returnFocus);   // the control that opened the editor, or the slides
      this.returnFocus = null;
      if (this.titleBefore) document.title = this.titleBefore;   // the presentation's own title again
      if (this.dirty) showToast(ui(this.draftFailed ? 'editor.draftFailed' : 'editor.closedWithDraft'));
    },
    /** The file as it was opened, or a draft kept from before (only a draft of this same file version). One question about
        the newest draft (older ones, of another tab or an earlier visit, are only counted): continue with it, keep it
        for later, or discard them all. Drafts kept for later go when this page writes a newer one (flushDraft). */
    async loadModel() {
      this.model = new DOMParser().parseFromString(ORIGINAL_HTML, 'text/html');
      // (a draft of another version of the file is not offered: it stays under its own key for that version)
      const drafts = await readDrafts();
      this.draftsOff = !!editorStorage.stalledAt;   // (the browser's storage did not answer: no drafts to offer, none kept; the status line says so)
      if (!drafts.length) return;
      const { key, draft } = drafts[0];
      const choice = await askAboutDraft(formatClockTime(new Date(draft.at)), drafts.length - 1);
      if (choice === 'discard') { for (const old of drafts) await editorDrafts.remove(old.key); return; }
      if (choice !== 'restore') return;   // "Not now": every draft stays for the next time (only age removes them: pruneDrafts)
      this.model = new DOMParser().parseFromString(draft.html, 'text/html');
      this.dirty = true;
      // the file as it was opened when the draft was made (its fingerprint): work brought back to it is no change
      if (typeof draft.clean === 'string') this.cleanPrint = draft.clean;
      // this draft is this page's own now (under its key: it goes when the work is back to the file or saved)
      if (key !== draftKey() && await editorDrafts.set(draftKey(), Object.assign({}, draft, { rev: 0 })) !== undefined) await editorDrafts.remove(key);
      this.wroteDraft = true;
      livePages.start();
      this.declinedDrafts = drafts.slice(1).map(old => ({ key: old.key, at: old.draft.at }));   // (older than the draft taken: they go with the next draft this page writes, unless their tab wrote again)
    },
    /** Times, texts and images changed in this browser (Settings, Texts drawer, image swap) go into the
        model; a slide or text changed in the editor since is left alone (applySlideSettingsTo checks that). */
    takeBrowserSettings() {
      runSafely('editor: browser settings', () => {
        const applied = this.applied || (this.applied = { estimates: {}, texts: {}, swaps: {} });
        // each change is taken once: a later edit in the editor is never overwritten by an older browser value
        const times = storage.read(CONFIG.storageKeys.estimates) || {};
        Object.keys(times).forEach(name => {
          if (applied.estimates[name] === times[name]) return;
          applied.estimates[name] = times[name];
          const scene = this.modelScenes().find(candidate => candidate.getAttribute('data-name') === name);
          if (scene && Number.isFinite(times[name])) scene.setAttribute('data-estimate', times[name]);
        });
        const texts = slideTexts.saved();
        const newTexts = Object.keys(texts).filter(key => applied.texts[key] !== JSON.stringify(texts[key]));
        if (newTexts.length) slideTexts.writeInto(this.model, newTexts);
        newTexts.forEach(key => { applied.texts[key] = JSON.stringify(texts[key]); });
        const newSwaps = Array.from(imageSwaps.swapped.keys()).filter(key => applied.swaps[key] !== imageSwaps.swapped.get(key).dataUrl.length + '|' + imageSwaps.swapped.get(key).fileName);
        if (newSwaps.length) imageSwaps.writeInto(this.model, newSwaps);
        newSwaps.forEach(key => { applied.swaps[key] = imageSwaps.swapped.get(key).dataUrl.length + '|' + imageSwaps.swapped.get(key).fileName; });
      });
      this.htmlCache = new WeakMap();   // the logo and slides may have changed: the next snapshot reads them again
    },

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
    snapshot() {
      const deckElement = this.model.getElementById('deck');
      return {
        children: Array.from(this.modelStage().childNodes).map(node => this.htmlOf(node)),
        title: this.model.title,
        deckStyle: deckElement.getAttribute('style'),
        routes: deckElement.getAttribute('data-routes'),   // the talk versions (editorRoutes)
        languages: deckElement.getAttribute('data-languages'),   // the languages of the slides (editorLanguages, round 25A)
        rehearsalAudio: deckElement.getAttribute('data-rehearsal-audio'),   // the rehearsal recordings kept in the file (rehearsalAudio, round 33B)
        speakerRoles: deckElement.getAttribute('data-speaker-roles'),   // the speakers' roles for the broadcast overlay (editorCues, round 34B)
        footer: deckElement.getAttribute('data-footer'), footerText: deckElement.getAttribute('data-footer-text'), guides: deckElement.getAttribute('data-editor-guides'), progressLine: deckElement.getAttribute('data-progress-line'), loop: deckElement.getAttribute('data-loop'), fontHeadings: deckElement.getAttribute('data-font-headings'), fontText: deckElement.getAttribute('data-font-text'), textScale: deckElement.getAttribute('data-text-scale'), talkMinutes: deckElement.getAttribute('data-talk-minutes'), optionalChapters: deckElement.getAttribute('data-optional-chapters'),   // (section 7; your guides, section 19)
        animations: this.model.getElementById('deckAnimations') ? this.model.getElementById('deckAnimations').textContent : '',
        textStyles: this.model.getElementById('deckTextStyles') ? this.model.getElementById('deckTextStyles').textContent : null,
        dataTables: this.model.getElementById('deckTables') ? this.model.getElementById('deckTables').textContent : null, dataBlocks: this.model.getElementById('deckBlocks') ? this.model.getElementById('deckBlocks').textContent : null,   // the data tables and reusable blocks (round 19B)
        customCss: this.model.getElementById('deckCustomCss') ? this.model.getElementById('deckCustomCss').textContent : null,
        customJs: this.model.getElementById('deckCustomJs') ? this.model.getElementById('deckCustomJs').textContent : null,
        assets: this.model.getElementById('deckAssets') ? this.model.getElementById('deckAssets').textContent : '',
        selectedName: this.selected ? this.selected.getAttribute('data-name') : null,
        selectedPath: editorCanvas.selectedPath ? editorCanvas.selectedPath.slice() : null,   // the element selected at that moment
        // the theme of this browser (theme gallery): taken back by Undo only for a step that changed it (themeChange)
        themeState: JSON.stringify([storage.read(CONFIG.storageKeys.theme), storage.read(CONFIG.storageKeys.colors)]),
      };
    },
    restore(snapshot) {
      this.modelStage().innerHTML = snapshot.children.join('');
      this.model.title = snapshot.title;
      const deckElement = this.model.getElementById('deck');
      if (snapshot.deckStyle === null) deckElement.removeAttribute('style'); else deckElement.setAttribute('style', snapshot.deckStyle);
      if (typeof snapshot.routes === 'string') deckElement.setAttribute('data-routes', snapshot.routes); else deckElement.removeAttribute('data-routes');   // the talk versions (editorRoutes)
      if (typeof snapshot.languages === 'string') deckElement.setAttribute('data-languages', snapshot.languages); else deckElement.removeAttribute('data-languages');   // the languages of the slides (round 25A)
      if (typeof snapshot.rehearsalAudio === 'string') deckElement.setAttribute('data-rehearsal-audio', snapshot.rehearsalAudio); else deckElement.removeAttribute('data-rehearsal-audio');   // the recordings kept in the file (round 33B)
      if (typeof snapshot.speakerRoles === 'string') deckElement.setAttribute('data-speaker-roles', snapshot.speakerRoles); else deckElement.removeAttribute('data-speaker-roles');   // the speakers' roles (round 34B)
      [['data-footer', snapshot.footer], ['data-footer-text', snapshot.footerText], ['data-editor-guides', snapshot.guides], ['data-progress-line', snapshot.progressLine], ['data-loop', snapshot.loop], ['data-font-headings', snapshot.fontHeadings], ['data-font-text', snapshot.fontText], ['data-text-scale', snapshot.textScale], ['data-talk-minutes', snapshot.talkMinutes], ['data-optional-chapters', snapshot.optionalChapters]].forEach(([name, value]) => { if (value === null || value === undefined) deckElement.removeAttribute(name); else deckElement.setAttribute(name, value); });
      if (snapshot.themeChange && snapshot.themeState) {   // a theme picked in the gallery: the one before (or after) again
        const [theme, colors] = JSON.parse(snapshot.themeState);
        storage.write(CONFIG.storageKeys.theme, theme);
        storage.write(CONFIG.storageKeys.colors, colors);
        colorSettings.apply();
      }
      if (this.model.getElementById('deckAnimations')) this.model.getElementById('deckAnimations').textContent = snapshot.animations;
      if (snapshot.textStyles !== null && snapshot.textStyles !== undefined) this.saveTextStyles(parseJsonOr(snapshot.textStyles, {}));
      else if (this.model.getElementById('deckTextStyles')) this.model.getElementById('deckTextStyles').textContent = '\n{}\n';   // made after that step
      [['deckTables', snapshot.dataTables], ['deckBlocks', snapshot.dataBlocks]].forEach(([id, value]) => { if (typeof value === 'string') writeDataBlock(id, value); else if (this.model.getElementById(id)) writeDataBlock(id, '\n{}\n'); });   // the data tables and reusable blocks (round 19B)
      if (snapshot.customCss !== null && snapshot.customCss !== undefined) editorCode.saveDeckCss(snapshot.customCss);
      else if (this.model.getElementById('deckCustomCss')) editorCode.saveDeckCss('');
      if (snapshot.customJs !== null && snapshot.customJs !== undefined) editorCode.saveDeckJs(snapshot.customJs);
      else if (this.model.getElementById('deckCustomJs')) editorCode.saveDeckJs('');
      editorCode.afterRestore();
      if (this.model.getElementById('deckAssets')) this.model.getElementById('deckAssets').textContent = snapshot.assets;
      const scenesNow = this.modelScenes();
      const keepPath = this.selected && this.selected.getAttribute('data-name') === snapshot.selectedName ? (snapshot.selectedPath !== undefined ? snapshot.selectedPath : editorCanvas.selectedPath) : null;
      const tabBefore = this.panelTab;
      this.select(scenesNow.find(scene => scene.getAttribute('data-name') === snapshot.selectedName) || scenesNow[0], true);   // (drawn once at the end of restore, with the element and tab it keeps)
      // undo keeps the element you were working on, and the Animations, Layers, Code or All slides tab when it was open
      // (e.g. after dragging a timeline bar, or changing the talk length in Check my slides)
      if (keepPath) { editorCanvas.selectedPath = keepPath; this.panelTab = 'element'; }
      else if (snapshot.selectedPath === null) editorCanvas.selectedPath = null;   // (nothing was selected then: after undoing an insert, nothing is)
      if (['animations', 'layers', 'code', 'deck'].includes(tabBefore)) this.panelTab = tabBefore;
      this.changed();
      this.renderAll();
    },
    /** Remembers the state before a change (for undo). */
    record() {
      if (this.oneStep) { if (this.oneStep.recorded) return; this.oneStep.recorded = true; }   // (asOneStep: only the first change records)
      const snapshot = this.snapshot();
      snapshot.label = this.nextLabel || ui('editor.historyChange');   // what this undo step takes back (the History list, section 20)
      snapshot.themeChange = !!this.nextThemeChange;
      snapshot.where = this.selected ? ui('editor.historySlide', { number: this.modelScenes().indexOf(this.selected) + 1 }) : '';   // (on which slide)
      snapshot.time = Date.now();
      editorLayers.closeHistory();   // its step numbers would be old now
      this.history.push(snapshot);
      if (this.history.length > CONFIG.editor.undoSteps) this.history.shift();
      this.future = [];
    },
    /** Runs `work` as ONE undo step named `label`, however many changes it makes (Check my slides: one Fix for a slide). */
    asOneStep(label, work) {
      this.oneStep = { recorded: false };
      try {
        work();
      } finally {
        const recorded = this.oneStep.recorded;
        this.oneStep = null;
        if (recorded && this.history.length) this.history[this.history.length - 1].label = label;
      }
    },
    undo() {
      if (!this.history.length) return;
      editorCanvas.finishTyping();
      editorLayers.closeHistory();
      const step = this.history.pop();
      editorCanvas.lastDuplicate = null;   // (smart duplicate: the next Ctrl+D starts fresh)
      const now = Object.assign(this.snapshot(), { label: step.label, time: step.time, where: step.where, themeChange: step.themeChange });
      this.future.push(now);
      this.restore(step);
      showToast(ui('editor.undid', { what: (step.label || ui('editor.historyChange')) + (step.where ? ' (' + step.where + ')' : '') }));   // (what went back, and where)
    },
    redo() {
      if (!this.future.length) return;
      editorLayers.closeHistory();
      const step = this.future.pop();
      editorCanvas.lastDuplicate = null;
      this.history.push(Object.assign(this.snapshot(), { label: step.label, time: step.time, where: step.where, themeChange: step.themeChange }));
      this.restore(step);
      showToast(ui('editor.redid', { what: (step.label || ui('editor.historyChange')) + (step.where ? ' (' + step.where + ')' : '') }));
    },
    /** A change: undo step first, then the change, then the screen and the draft. */
    edit(change, options) {
      this.record();
      change();
      this.changed(options && options.node);
      if (!options || options.render !== false) this.renderAll();
    },
    /** A slide got another name: agenda buttons that point to it (data-goto, data-until) follow. */
    renameLinks(oldName, name) {
      if (!oldName || oldName === name) return;
      ['data-goto', 'data-until', 'data-branch', 'data-rejoin'].forEach(attribute => this.model.querySelectorAll('[' + attribute + '="' + CSS.escape(oldName) + '"]').forEach(link => {
        link.setAttribute(attribute, name);   // agenda buttons keep pointing to this slide
        this.changedNodes.add(link.closest('section.scene') || link);
      }));
      editorRoutes.renameSlide(oldName, name);   // and the talk versions
    },
    /** Marks a node (and its slide) as changed, keeps a draft, shows "not saved". */
    changed(node) {
      if (node) {
        this.changedNodes.add(node);
        const scene = node.closest && node.closest('section.scene');
        if (scene) this.changedNodes.add(scene);
      }
      this.dirty = true;
      this.revision = (this.revision || 0) + 1;   // (which work a draft holds: a save clears only the drafts it covers)
      this.draftPending = true;   // (written after the short wait, or at once when the page is hidden or left)
      this.renderStatus();
      clearTimeout(this.draftTimer);
      this.draftTimer = setTimeout(() => this.flushDraftWhenIdle(), Math.min(CONFIG.editor.draftMaxMs, Math.max(CONFIG.editor.draftAfterMs, 4 * (this.draftCostMs || 0))));
    },
    /** The draft is written in a free moment of the page (typing, dragging and the redraw come first); a hidden or closing page writes it at once (flushDraft). */
    flushDraftWhenIdle() {
      if (typeof requestIdleCallback !== 'function') { this.flushDraft(); return; }
      cancelIdleCallback(this.draftIdle);
      this.draftIdle = requestIdleCallback(() => { this.draftIdle = 0; this.flushDraft(); }, { timeout: CONFIG.editor.draftIdleMs });
    },

    /** Writes the draft now (instead of after the short wait). */
    flushDraft() {
      if (!this.dirty || !this.model) return Promise.resolve();
      clearTimeout(this.draftTimer);
      if (this.draftIdle) { cancelIdleCallback(this.draftIdle); this.draftIdle = 0; }
      this.draftPending = false;
      const started = performance.now();
      const html = this.serialize();
      // the file as it was opened: kept whole, or (after a restored draft) only its fingerprint
      if (this.cleanHtml !== undefined && !this.cleanPrint) this.cleanPrint = textFingerprint(this.cleanHtml);
      const backToClean = this.cleanHtml !== undefined ? html === this.cleanHtml : !!this.cleanPrint && textFingerprint(html) === this.cleanPrint;
      if (backToClean) {   // nothing really changed (an automatic tidy-up, or undone again): no draft, nothing unsaved
        this.dirty = false;
        this.renderStatus();
        if (!this.wroteDraft) return Promise.resolve();   // (a draft of another version of the file is not this page's to remove)
        this.wroteDraft = false;
        return editorDrafts.remove(draftKey());
      }
      this.wroteDraft = true;
      livePages.start();   // (from the first draft on, other pages see that this one is open)
      this.draftWrites = (this.draftWrites || 0) + 1;   // (a write still running: leaving the page now asks first)
      return editorDrafts.set(draftKey(), { html, at: Date.now(), base: fileFingerprint(), clean: this.cleanPrint, rev: this.revision || 0 }).then(result => { this.draftWrites--; this.draftCostMs = performance.now() - started; this.draftWritten(result !== undefined); if (result !== undefined) this.dropDeclinedDrafts(); });
    },
    /** Every few seconds: when this page has unsaved work and its draft is gone from the browser's storage, it is written again. */
    async keepOwnDraft() {
      if (!this.dirty || !this.model || !this.wroteDraft || this.draftFailed || this.draftPending || this.draftWrites > 0 || editorStorage.stalledAt) return;
      const kept = await editorDrafts.get(draftKey());
      if (kept === undefined && this.dirty && !this.draftPending && !(this.draftWrites > 0) && !editorStorage.stalledAt) this.flushDraft();
    },
    /** The older drafts that were only counted when this page took the newest one are older than the work it keeps now: removed,
        except one whose tab is open or has written it again since (its own time differs from the one seen). */
    async dropDeclinedDrafts() {
      const list = this.declinedDrafts;
      this.declinedDrafts = null;
      if (!list) return;
      for (const { key, at } of list) {
        if (key === draftKey()) continue;
        const draft = await editorDrafts.get(key);
        if (draft && draft.at === at && !livePages.ownerOpen(key, draft)) await editorDrafts.remove(key);
      }
    },
    /** After a draft write: a failure (blocked or full browser storage) shows in the status line and once as a message. */
    draftWritten(ok) {
      const failedBefore = this.draftFailed;
      this.draftFailed = !ok;
      if (ok) this.draftsOff = false;
      if (!ok && !failedBefore) showToast(ui('editor.draftFailed'));
      this.renderStatus();
      if (ok && !this.draftsPruned) { this.draftsPruned = true; pruneDrafts(); }
    },

    /* ---- Saving ---- */
    /** The model as an HTML file: themes, spotlight and interface texts of this browser written in,
        numbered slide banners, unused assets dropped. */
    serialize(options) {
      const { newFile, savedAt, previewCopy, withoutEditor, withoutPresenter, withoutNotes, scope, review, narrated, notesTranscript, showPack } = options || {};
      const bakedLanguage = options && options.language !== undefined ? options.language : previewCopy ? editorLanguages.code() : '';   // (Save one language…, and a preview, a PDF or a cue sheet in the language shown: round 25A)
      const asNewFile = newFile || previewCopy;
      // the big texts (fonts, icons, the program, the style sheet, the files) stay out of the copy: it holds short markers
      // that are put back in the written text, so a draft does not clone, write and join megabytes on every change
      const held = [], parts = [];
      this.model.querySelectorAll('script, style').forEach(element => {
        const text = element.firstChild;
        if (!text || element.childNodes.length !== 1 || text.nodeType !== Node.TEXT_NODE || text.data.length < 100000 || /^(deckThemes|deckUiTexts)$/.test(element.id)) return;
        held.push({ element, text, data: text.data, marker: '@@deck-part-' + held.length + '@@' });
      });
      held.forEach(item => { item.text.data = item.marker; });
      let copy;
      try { copy = this.model.cloneNode(true); } finally { held.forEach(item => { item.text.data = item.data; }); }
      held.forEach(item => { if (item.element.id !== 'deckAssets') parts.push([item.marker, item.data]); });
      applyGlobalSettingsTo(copy);
      if (scope) narrowToSlides(copy, scope.names, !!scope.version);   // only the slides chosen (Save a copy with the slides only…); their pictures stay, the others' go below
      if (withoutEditor) stripAuthoringData(copy);   // (the data tables and reusable blocks, with the marks that link to them, are the editor's: before the unused pictures are dropped)
      if (withoutEditor) copy.querySelectorAll('template#slideTemplates').forEach(templates => templates.remove());   // (the layouts of + Slide leave with the editor: so do the pictures only they use)
      if (savedAt) copy.getElementById('deck').setAttribute('data-saved-at', savedAt);   // to check after the reload
      if (withoutEditor || withoutPresenter || previewCopy || review || narrated) copy.getElementById('deck').removeAttribute('data-rehearsal-audio');   // (the author's own voice recordings never go in a copy for others; their sounds go with the unused files below: round 33B)
      editorRoutes.writeIds(copy.getElementById('deck'));   // talk versions from before ids get theirs
      if (previewCopy) copy.getElementById('deck').setAttribute('data-preview-copy', '');   // "Play from here": no editor there
      renumberSlideBanners(copy);
      const assetsBlock = copy.getElementById('deckAssets');
      if (assetsBlock && held.some(item => item.element.id === 'deckAssets')) {   // (unused files dropped; the text is built from the saved lines)
        const marker = held.find(item => item.element.id === 'deckAssets').marker;
        parts.push([marker, assetsBlockText(pruneAssetsOf(copy, readAssetsOf(this.model)))]);
      } else writeAssetsOf(copy, pruneAssetsOf(copy, readAssetsOf(copy)));
      if (asNewFile || withoutEditor || withoutPresenter) giveNewDeckId(copy);
      if (narrated) {   // (a narrated copy plays by itself after a Start click: round 24B)
        copy.getElementById('deck').setAttribute('data-narrated', '');
        copy.getElementById('deck').setAttribute('data-narrated-id', Math.random().toString(36).slice(2, 10) + Date.now().toString(36));   // (its lesson progress is kept under this id, so two narrated copies never share it)
      }
      if (review) { copy.getElementById('deck').setAttribute('data-review', ''); copy.getElementById('deck').setAttribute('data-review-of', DECK_ID.replace(/-copy-[a-z0-9]+$/, '')); }   // (a copy for review: round 23B)
      // a copy to share without the editor and/or the presenter view: the code between their marks goes (EDITOR-ONLY,
      // PRESENTER-ONLY; build.py --without does the same), the editor's texts and slide templates too
      if (withoutEditor) {
        copy.getElementById('deck').setAttribute('data-no-editor', '');
        const texts = copy.getElementById('deckUiTexts');
        const table = texts && parseJsonOr(texts.textContent, null);
        if (table) texts.textContent = '\n' + JSON.stringify(Object.fromEntries(Object.entries(table).filter(([key]) => !/^(editor\.|cmd\.|fx\.set\.|fx\.hint\.)/.test(key))), null, 2) + '\n';
      }
      if (withoutEditor && showPack) copy.getElementById('deck').setAttribute('data-show-pack', '');   // (the audience copy of a show pack: only this copy prints itself at #print-pdf)
      if (withoutEditor) copy.querySelectorAll('[data-editor-note]').forEach(element => element.removeAttribute('data-editor-note'));
      if (withoutEditor || review || narrated || withoutNotes || withoutPresenter) { copy.querySelectorAll('[data-cues]').forEach(element => element.removeAttribute('data-cues')); copy.getElementById('deck').removeAttribute('data-speaker-roles'); }   // (the production cues are private like the speaker notes: never in a copy for others, round 34B)
      if (withoutEditor && !review) { copy.querySelectorAll('[data-rid]').forEach(element => element.removeAttribute('data-rid')); copy.getElementById('deck').removeAttribute('data-rid-next'); }   // (the ids that tie a review comment to its element: only a copy for review carries them)
      if (withoutEditor) copy.querySelectorAll('[data-review-ids]').forEach(element => element.removeAttribute('data-review-ids'));   // (the comments imported from reviewers)
      if (withoutEditor) copy.querySelectorAll('[data-editor-home]').forEach(element => element.removeAttribute('data-editor-home'));   // (a place in the layout before a drag: for Reset the layout)   // (notes for the editor stay in the editor's file)
      if (withoutEditor) copy.getElementById('deck').removeAttribute('data-editor-guides');   // (so do its guides)
      if (withoutPresenter) copy.getElementById('deck').setAttribute('data-no-presenter', '');
      if (narrated && notesTranscript) editorNarration.bakeTranscripts(copy);   // (a slide with a narration but no captions keeps its notes as its transcript, before the notes go: round 28B)
      // slides only (for the audience): the speaker notes go too, so nobody reads your cues in the file
      if (withoutNotes) copy.querySelectorAll('.speaker-notes').forEach(notes => notes.remove());
      if (withoutNotes) copy.querySelectorAll('[data-note-step]').forEach(line => line.removeAttribute('data-note-step'));
      // example-text marks only matter to the editor (Check my slides): view-only and slides-only copies, and the Play-from-here copy, do not carry them
      if (withoutEditor || withoutNotes || previewCopy) copy.querySelectorAll('[data-sample], [data-samples]').forEach(element => { element.removeAttribute('data-sample'); element.removeAttribute('data-samples'); });
      if (bakedLanguage) editorLanguages.bake(copy, bakedLanguage);   // one language written into the slides, the others and the list taken out (round 25A)
      let html = serializeDocument(copy);
      if (parts.length) {   // the big texts go back in (one pass, joined as they are used)
        let joined = '', from = 0;
        parts.map(([marker, text]) => [html.indexOf(marker), marker, text]).filter(item => item[0] >= 0).sort((a, b) => a[0] - b[0]).forEach(([at, marker, text]) => { joined += html.slice(from, at) + text; from = at + marker.length; });
        html = joined + html.slice(from);
      }
      if (withoutEditor) html = html.replace(markedPart('EDITOR'), '');
      if (withoutPresenter) html = html.replace(markedPart('PRESENTER'), '');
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
      copy.getElementById('deckAnimations').textContent = '\n{}\n';
      ['deckTables', 'deckBlocks'].forEach(id => { const block = copy.getElementById(id); if (block) block.textContent = '\n{}\n'; });   // (the data tables and reusable blocks of this presentation stay with it)
      copy.getElementById('deck').removeAttribute('data-talk-minutes'); copy.getElementById('deck').removeAttribute('data-optional-chapters');   // (the talk length belongs to this presentation)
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

    /* ---- Slides ---- */
    select(scene, redrawLater) {
      editorCanvas.finishTyping();
      if (editorMotion.drawing) editorMotion.setDrawing(false);   // Draw a path belongs to one element on one slide
      this.selected = scene || null;
      editorCanvas.selectElement(null);
      if (this.element && !redrawLater) this.renderAll();   // (redrawLater: the caller draws everything once itself, after its own steps; round 30A)
    },
    selectedIndex() { return this.modelScenes().indexOf(this.selected); },
    insertSlide(source, after) {
      const scene = this.model.importNode(source, true);
      // (a layout's notes are only an example of what to say: a new slide starts with none)
      if (/^template-/.test(source.getAttribute('data-name') || '')) scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => { notes.innerHTML = ''; });
      const name = freeSlideName(source.getAttribute('data-name'), this.model);
      scene.setAttribute('data-name', name);
      const title = (scene.getAttribute('data-title') || '').replace(/^Template: /, '');
      scene.setAttribute('data-title', title.charAt(0).toUpperCase() + title.slice(1));
      scene.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));   // ids must stay unique
      scene.removeAttribute('data-category');   // (only the layouts in + Slide have one)
      scene.removeAttribute('data-keywords');   // (the search words of + Slide: layoutFinder)
      scene.classList.remove('is-active');
      // templates sit 2 spaces deeper in the file: the copy gets the indentation of a slide
      const walker = this.model.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('\n    ')) walker.currentNode.nodeValue = walker.currentNode.nodeValue.replace(/\n {2}/g, '\n');
      // agenda buttons of a template point to template slides: point them to the slides after this one instead
      const following = after ? this.modelScenes().slice(this.modelScenes().indexOf(after) + 1) : [];
      let next = 0;
      scene.querySelectorAll('[data-goto^="template-"]').forEach(link => {
        const target = following[next++];
        if (target) link.setAttribute('data-goto', target.getAttribute('data-name')); else link.removeAttribute('data-goto');
      });
      scene.querySelectorAll('[data-until^="template-"]').forEach(link => link.removeAttribute('data-until'));
      if (/^template-/.test(source.getAttribute('data-name') || '')) editorTools.markLayoutSamples(scene);   // (its example texts: until typed over)
      const banner = this.model.createComment(' ==================== SLIDE ' + name + ' ==================== ');
      const anchor = after ? after.nextSibling : this.endOfSlidesMarker();
      const parent = after ? after.parentNode : this.modelStage();
      parent.insertBefore(this.model.createTextNode('\n\n  '), anchor);
      parent.insertBefore(banner, anchor);
      parent.insertBefore(this.model.createTextNode('\n  '), anchor);
      parent.insertBefore(scene, anchor);
      return scene;
    },
    endOfSlidesMarker() {
      return Array.from(this.modelStage().childNodes).find(node => node.nodeType === Node.COMMENT_NODE && /END OF THE SLIDES/.test(node.data)) || null;
    },
    /** Change layout… (Slide menu, Slide tab, Ctrl+K): the slide is made again from the chosen layout, as PowerPoint's
        Layout does: its title, its small label and its texts (points, paragraphs, card texts, in order) go into the new
        layout's places; texts with no place go into its list (extra points) or else into the speaker notes; places left
        over in a list go. The slide keeps its name (links to it still work), its title, time, transition, background
        and speaker notes. One undo step. */
    changeLayout(source) {
      const old = this.selected;
      this.layoutChange = false;
      if (!old) return;
      const content = scene => scene.querySelector(':scope > .content') || scene;
      const textual = 'li, p, h3, blockquote';
      const pieces = scene => Array.from(content(scene).querySelectorAll(textual)).filter(node => !node.closest('.speaker-notes, .eyebrow') &&
        !node.querySelector(textual) && node.textContent.trim());
      const heading = scene => content(scene).querySelector('h1, h2');
      let made = null, leftOver = 0;
      this.edit(() => {
        made = this.insertSlide(source, old);
        // the title, the small label, then the texts in order
        const oldHeading = heading(old), newHeading = heading(made);
        if (oldHeading && newHeading) { newHeading.innerHTML = oldHeading.innerHTML; editorLanguages.carry(oldHeading, newHeading); editorTools.unmarkSample(newHeading); }
        const oldLabel = content(old).querySelector('.eyebrow'), newLabel = content(made).querySelector('.eyebrow');
        if (oldLabel && newLabel) { newLabel.textContent = oldLabel.textContent.trim(); editorLanguages.carry(oldLabel, newLabel); editorTools.unmarkSample(newLabel); }
        else if (newLabel && !oldLabel) newLabel.remove();   // (the old slide had none: no "Topic" placeholder)
        const sources = pieces(old), texts = sources.map(node => node.innerHTML.trim());
        const places = pieces(made);
        places.forEach((place, index) => { if (index < texts.length) { place.innerHTML = texts[index]; editorLanguages.carry(sources[index], place); editorTools.unmarkSample(place); } });
        const list = content(made).querySelector('ul, ol');
        const extra = texts.slice(places.length);
        if (extra.length && list && list.lastElementChild) extra.forEach((text, at) => { const point = list.lastElementChild.cloneNode(false); point.innerHTML = text; editorLanguages.carry(sources[places.length + at], point); point.removeAttribute('data-reveal-step'); list.appendChild(point); });
        else leftOver = extra.length;
        if (list && texts.length && texts.length < places.length) places.slice(texts.length).filter(place => place.matches('li') && list.contains(place)).forEach(place => place.remove());
        // what belongs to the slide itself: its name (links keep working), title, time, transition, background, notes
        const name = old.getAttribute('data-name');
        Array.from(old.attributes).forEach(attribute => { if (attribute.name !== 'class') made.setAttribute(attribute.name, attribute.value); });
        old.classList.forEach(name => { if (!name.startsWith('is-')) made.classList.add(name); });   // (its own classes too, e.g. a look of its own)
        const oldNotes = old.querySelector(':scope > .speaker-notes'), newNotes = made.querySelector(':scope > .speaker-notes');
        if (oldNotes && newNotes) newNotes.replaceWith(oldNotes.cloneNode(true));
        else if (oldNotes) made.appendChild(oldNotes.cloneNode(true));
        else if (newNotes) newNotes.innerHTML = '';
        const notes = made.querySelector(':scope > .speaker-notes');
        if (leftOver && notes) notes.insertAdjacentHTML('beforeend', extra.map(text => '<p>' + text + '</p>').join(''));
        // the old slide goes, with its banner comment
        for (let node = old.previousSibling; node && (node.nodeType === Node.TEXT_NODE && !node.nodeValue.trim() || node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data));) {
          const previous = node.previousSibling;
          const banner = node.nodeType === Node.COMMENT_NODE;
          node.remove();
          node = previous;
          if (banner) break;
        }
        old.remove();
        made.setAttribute('data-name', name);
      }, { render: false });
      this.select(made);
      this.closeDialog();
      showToast(ui(leftOver ? 'editor.layoutChangedNotes' : 'editor.layoutChanged', { count: leftOver }));
    },
    addSlide(source) {
      let added = null;
      this.edit(() => { added = this.insertSlide(source, this.selected); }, { render: false });
      this.select(added);
      this.closeDialog();
    },
    /** glide: ⧉ Duplicate to glide: first every block of the slide (its freely placed elements and the blocks of its layout
        column) gets a data-morph name of its own, so in the copy right after it they glide from where they were to where you
        put them (move, resize, recolour them there). */
    duplicateSlide(glide) {
      if (!this.selected) return;
      if (isScriptedSlide(this.selected)) { showToast(ui('editor.scriptedNoCopy')); return; }
      let added = null, named = 0;
      this.edit(() => {
        if (glide) {
          const used = new Set(Array.from(this.model.querySelectorAll('[data-morph]')).map(element => element.getAttribute('data-morph')));
          let number = 0;
          Array.from(this.selected.querySelectorAll(':scope > .is-free, :scope > .content > *')).filter(element => !element.matches('.speaker-notes, style, script, template')).forEach(element => {
            if (element.getAttribute('data-morph')) return;   // (one it had keeps its name)
            // not a click item or a block holding one (it would show before its click), nor one holding a glide name of its own
            if (element.matches('[data-reveal-step]') || element.querySelector('[data-reveal-step], [data-morph]')) return;
            let name;
            do { name = 'glide-' + (++number); } while (used.has(name));
            used.add(name);
            element.setAttribute('data-morph', name);
            named++;
          });
          this.changedNodes.add(this.selected);
        }
        added = this.insertSlide(this.selected, this.selected);
      }, { render: false });
      this.select(added);
      showToast(glide ? ui('editor.duplicateGlideDone', { count: named }) : ui('editor.slideDuplicated'));   // (the copy is the slide you see now)
    },
    deleteSlide() {
      if (!this.selected || this.modelScenes().length <= 1) return;
      if (!askToConfirm(ui('editor.confirmDelete', { title: this.selected.getAttribute('data-title') || this.selected.getAttribute('data-name') }))) return;
      const scenesBefore = this.modelScenes();
      const index = scenesBefore.indexOf(this.selected);
      const title = this.selected.getAttribute('data-title') || this.selected.getAttribute('data-name');
      this.edit(() => { this.detachSlide(this.selected); editorRoutes.dropMissing(); }, { render: false });   // (its name leaves the talk versions in the same step)
      this.select(this.modelScenes()[Math.min(index, this.modelScenes().length - 1)]);
      showToast(ui('editor.slideDeleted', { title }));   // (as an element's Delete: what went, and how it comes back)
    },
    /** The SLIDE banner comment right before a slide, if there is one. */
    bannerOf(scene) {
      let node = scene.previousSibling;
      while (node && node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) node = node.previousSibling;
      return node && node.nodeType === Node.COMMENT_NODE && /SLIDE/.test(node.data) ? node : null;
    },
    /** Takes a slide out of the stage with its banner and the blank lines before them; returns the banner. */
    detachSlide(scene) {
      const banner = this.bannerOf(scene);
      let first = banner || scene;
      while (first.previousSibling && first.previousSibling.nodeType === Node.TEXT_NODE && !first.previousSibling.textContent.trim()) first.previousSibling.remove();
      if (banner) {
        while (banner.nextSibling && banner.nextSibling !== scene) banner.nextSibling.remove();   // the space between banner and slide
        banner.remove();
      }
      scene.remove();
      return banner;
    },
    /** Moves a slide to before `target` (or to the end). Its banner comment goes along. */
    moveSlide(scene, target) {
      if (!scene || scene === target) return;
      const named = !this.nextLabel;   // (the undo step says what it takes back; a button names its own)
      if (named) this.nextLabel = ui('editor.historyMoveSlide');
      try {
        this.edit(() => {
          const banner = this.detachSlide(scene);
          const parent = this.modelStage();
          const anchorNode = target ? (this.bannerOf(target) || target) : this.endOfSlidesMarker();
          // the new slide goes before the blank lines that lead to the anchor, so the layout stays tidy
          let anchor = anchorNode;
          while (anchor && anchor.previousSibling && anchor.previousSibling.nodeType === Node.TEXT_NODE && !anchor.previousSibling.textContent.trim()) anchor = anchor.previousSibling;
          parent.insertBefore(this.model.createTextNode('\n\n  '), anchor);
          if (banner) {
            parent.insertBefore(banner, anchor);
            parent.insertBefore(this.model.createTextNode('\n  '), anchor);
          }
          parent.insertBefore(scene, anchor);
        }, { node: scene });
      } finally { if (named) this.nextLabel = null; }   // (also when the move failed: the next change must not carry this name)
    },
    moveSelectedBy(steps) {
      const list = this.modelScenes();
      const index = list.indexOf(this.selected);
      const targetIndex = index + steps;
      if (index < 0 || targetIndex < 0 || targetIndex >= list.length) return;
      this.moveSlide(this.selected, steps < 0 ? list[targetIndex] : list[targetIndex + 1] || null);
    },

    /* ---- Screen ---- */
    build() {
      const element = this.element = document.createElement('div');
      element.className = 'editor';
      element.innerHTML =
        '<header class="editor-bar">' +
          '<button class="editor-compact-button editor-compact-slides" data-action="touch-slides" aria-pressed="false" data-ui-title="editor.touchSlidesTooltip"><span aria-hidden="true">▤</span><span class="editor-compact-label" data-ui="editor.touchSlides"></span></button>' +   // tablets and phones (20f)
          '<b class="editor-title" data-ui="editor.title"></b>' +
          '<nav class="editor-menubar" role="menubar" data-ui-aria-label="editor.menubar"></nav>' +   // filled by section 20c
          '<span class="editor-bar-group">' +
            '<button data-action="undo" data-ui="editor.undo" data-ui-title="editor.undoTooltip"></button>' +
            '<button class="editor-history-button" data-action="history" data-ui-title="editor.historyTooltip" data-ui-aria-label="editor.historyTooltip">▾</button>' +
            '<button data-action="redo" data-ui="editor.redo" data-ui-title="editor.redoTooltip"></button>' +
          '</span><span class="editor-bar-group">' +
            '<button class="editor-insert-button" data-action="insert-menu" data-ui="editor.insertMenu" data-ui-title="editor.insertMenuTooltip"></button>' +
            '<button class="editor-find-button" data-action="command-palette" data-ui="editor.findButton" data-ui-title="editor.findButtonTooltip"></button>' +
          '</span><span class="editor-bar-group editor-lang-group"><select class="editor-lang-select" data-ui-title="editor.langSwitchTooltip" data-ui-aria-label="editor.langSwitchLabel"></select></span>' +   // the language of the slides (round 25A)
          '<span class="editor-bar-spacer"></span>' +
          '<span class="editor-bar-group">' +
            '<button data-action="play" data-ui="editor.play" data-ui-title="editor.playTooltip"></button>' +
            '<button class="is-primary" data-action="save" data-ui="editor.save" data-ui-title="editor.saveTooltip"></button>' +
            '<button data-action="close" data-ui="editor.close"></button>' +
            '<button class="editor-compact-button editor-more-button" data-action="touch-more" aria-haspopup="menu" data-ui-title="editor.touchMore" data-ui-aria-label="editor.touchMore">⋯</button>' +   // tablets and phones (20f)
            '<button class="editor-compact-button editor-compact-panel" data-action="touch-panel" aria-pressed="false" data-ui-title="editor.touchPanelTooltip"><span aria-hidden="true">⚙&#xFE0E;</span><span class="editor-compact-label" data-ui="editor.touchPanel"></span></button>' +
          '</span>' +
        '</header>' +
        '<button class="editor-edge-tab is-left" data-dock="left" data-ui-title="editor.dockSlidesTooltip"><span data-ui="editor.dockSlides"></span></button>' +
        '<button class="editor-edge-tab is-right" data-dock="right" data-ui-title="editor.dockPanelTooltip"><span data-ui="editor.dockPanel"></span></button>' +
        '<nav class="editor-slides editor-dock" data-dock="left" data-ui-aria-label="editor.slides">' +
          '<div class="editor-dock-head"><b data-ui="editor.dockSlides"></b><button class="editor-pin" data-action="pin-left" data-ui-title="editor.pinTooltip" aria-pressed="false">📌</button>' +
            '<button class="editor-compact-button editor-dock-close" data-action="touch-close-dock" data-ui-title="editor.touchCloseDock" data-ui-aria-label="editor.touchCloseDock">×</button></div>' +
          '<ol class="editor-slide-list" role="listbox" data-ui-aria-label="editor.slides"></ol>' +
          '<div class="editor-slide-actions">' +
            '<button data-action="add-slide" data-ui="editor.addSlide"></button>' +
            '<button data-action="duplicate-slide" data-ui="editor.duplicateSlide"></button>' +
            '<button data-action="duplicate-glide" data-ui="editor.duplicateGlide" data-ui-title="editor.duplicateGlideTooltip"></button>' +
            '<button data-action="overview" data-ui="editor.overview" data-ui-title="editor.overviewTooltip"></button>' +
            '<button data-action="delete-slide" data-ui="editor.deleteSlide"></button>' +
            '<button data-action="slide-up" data-ui-title="editor.slideUp" data-ui-aria-label="editor.slideUp">↑</button>' +
            '<button data-action="slide-down" data-ui-title="editor.slideDown" data-ui-aria-label="editor.slideDown">↓</button>' +
          '</div>' +
        '</nav>' +
        '<main class="editor-canvas" data-ui-aria-label="editor.regionSlide"><div class="editor-canvas-scroll"><div class="editor-stage-box"><div class="editor-stage still-slide"></div></div></div></main>' +
        '<aside class="editor-panel editor-dock" data-dock="right">' +
          '<div class="editor-dock-head"><b data-ui="editor.dockPanel"></b><span class="editor-dock-tools"><button class="editor-tips-toggle" data-action="toggle-tips" aria-pressed="false" data-ui="editor.tips" data-ui-title="editor.tipsTooltip"></button>' +
            '<button class="editor-pin" data-action="pin-right" data-ui-title="editor.pinTooltip" aria-pressed="false">📌</button>' +
            '<button class="editor-compact-button editor-dock-close" data-action="touch-close-dock" data-ui-title="editor.touchCloseDock" data-ui-aria-label="editor.touchCloseDock">×</button></span></div>' +
          '<div class="editor-tabs" role="tablist">' +
            '<button role="tab" data-tab="element" data-ui="editor.tabElement"></button>' +
            '<button role="tab" data-tab="layers" data-ui="editor.tabLayers"></button>' +
            '<button role="tab" data-tab="animations" data-ui="editor.tabAnimations"></button>' +
            '<button role="tab" data-tab="slide" data-ui="editor.tabSlide"></button>' +
            '<button role="tab" data-tab="deck" data-ui="editor.tabDeck" data-ui-title="editor.tabDeckTooltip"></button>' +
            '<button role="tab" data-tab="code" data-ui="editor.tabCode" data-ui-title="editor.tabCodeTooltip"></button>' +
          '</div>' +
          '<div class="editor-panel-body" role="tabpanel"></div>' +
        '</aside>' +
        '<section class="editor-timeline" tabindex="-1" data-ui-aria-label="editor.tlTitle">' +   // the animation panel (section 20d)
          '<div class="timeline-resize" data-ui-title="editor.tlResize"></div>' +
          '<header class="timeline-head"><b data-ui="editor.tlTitle"></b><span class="timeline-sections"></span>' +
            '<button data-tl="play" data-ui="editor.playSlide"></button>' +
            '<button data-tl="key-here" data-ui="editor.tlKeyHere" data-ui-title="editor.tlKeyHereTooltip"></button>' +
            '<button data-tl="graph" aria-pressed="false" data-ui="editor.tlGraph" data-ui-title="editor.tlGraphTooltip"></button>' +
            '<button data-tl="ease" data-ui="editor.tlEase" data-ui-title="editor.tlEaseTooltip"></button>' +
            '<span class="editor-bar-spacer"></span>' +
            '<button data-tl="zoom-out" data-ui-title="editor.tlZoomOut" data-ui-aria-label="editor.tlZoomOut">−</button>' +
            '<button data-tl="zoom-fit" data-ui="editor.tlFit" data-ui-title="editor.tlFitTooltip"></button>' +
            '<button data-tl="zoom-in" data-ui-title="editor.tlZoomIn" data-ui-aria-label="editor.tlZoomIn">+</button>' +
            '<button data-tl="close" data-ui-title="editor.tlHide" data-ui-aria-label="editor.tlHide">×</button></header>' +
          '<div class="timeline-body"></div><div class="tl-readout" hidden></div>' +
        '</section>' +
        '<div class="editor-bottom"><div class="editor-bottom-bar"><p class="editor-bottom-hint" data-ui="editor.bottomBarHint"></p></div>' +   // an upright tablet: the selection's controls and the slides in the room under the slide (js 20f editorFilmstrip)
          '<ul class="editor-filmstrip" role="list" data-ui-aria-label="editor.filmstrip"></ul></div>' +
        '<footer class="editor-statusbar">' +   // save state · slide n / m · the selection · zoom, grid, snap
          '<span class="editor-status" aria-live="polite"></span><span class="editor-file"></span>' +
          '<span class="status-slide"></span><span class="status-selection"></span><span class="status-overflow" role="button" tabindex="0" hidden></span>' +
          '<button class="editor-view-toggle editor-strip-toggle" data-action="toggle-filmstrip" aria-pressed="true" data-ui="editor.stripToggle" data-ui-title="editor.stripToggleTooltip"></button>' +   // (an upright tablet only)
          '<button class="editor-form-switch" data-form="toggle" aria-pressed="false" data-ui-title="editor.formSwitchTooltip"></button>' +   // the form view (section 20g)
          '<span class="editor-zoom"><button data-action="zoom-out" data-ui-title="editor.zoomOut" data-ui-aria-label="editor.zoomOut">−</button>' +
          '<button class="editor-zoom-level" data-action="zoom-fit" data-ui-title="editor.zoomFit">100%</button>' +
          '<button data-action="zoom-in" data-ui-title="editor.zoomIn" data-ui-aria-label="editor.zoomIn">+</button>' +
          '<button class="editor-view-toggle" data-action="view-grid" aria-pressed="false" data-ui="editor.grid" data-ui-title="editor.gridTooltip"></button>' +
          '<button class="editor-view-toggle" data-action="view-snap" aria-pressed="true" data-ui="editor.snap" data-ui-title="editor.snapTooltip"></button>' +
          '<button data-action="guide-add-x" data-ui-title="editor.guideAddX" data-ui-aria-label="editor.guideAddX">+ ┃ ' + escapeHtml(ui('editor.guideWord')) + '</button><button data-action="guide-add-y" data-ui-title="editor.guideAddY" data-ui-aria-label="editor.guideAddY">+ ━ ' + escapeHtml(ui('editor.guideWord')) + '</button>' +
          '<button class="editor-view-toggle" data-action="view-timeline" aria-pressed="true" data-ui="editor.tlTitle" data-ui-title="editor.tlToggleTooltip"></button></span>' +
        '</footer>' +
        '<div class="editor-dialog" role="dialog" aria-modal="true" aria-labelledby="editorDialogTitle" hidden><div class="editor-dialog-card"><div class="editor-dialog-head"><h2 id="editorDialogTitle" data-ui="editor.chooseTemplate"></h2>' +
          '<button data-action="close-dialog" data-ui="editor.cancel"></button></div><div class="editor-template-grid"></div></div></div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      element.addEventListener('click', event => {
        const button = event.target.closest('button[data-action]');
        // blur after a click: the element keys work right away; pressed with the keyboard (Enter, Space: no click count) it keeps the keyboard
        if (button && element.contains(button)) { if (event.detail) button.blur(); this.runAction(button.dataset.action, button); }
        const tab = event.target.closest('.editor-tabs button[data-tab]');
        if (tab) { if (event.detail) tab.blur(); this.panelTab = tab.dataset.tab; this.renderPanel(); }
      });
      // the panel's tabs: ← → go to the next tab and open it (as tabs do everywhere)
      element.querySelector('.editor-tabs').addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
        const tabs = Array.from(element.querySelectorAll('.editor-tabs button[data-tab]')).filter(tab => !tab.disabled);
        const index = tabs.indexOf(document.activeElement);
        if (index < 0) return;
        event.preventDefault();
        event.stopPropagation();   // (the arrows must not also move the selected element)
        const next = tabs[event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        this.panelTab = next.dataset.tab;
        this.renderPanel();
      });
      this.setUpSlideList();
      editorCanvas.setUp(element);
      editorTools.setUp();
      editorLayers.setUp();
      editorTouch.setUp();   // tablets and phones: gestures, drawers, the keyboard (section 20f; before the docks' layout)
      editorForm.setUp();   // the form view (section 20g)
      editorCommands.setUp();   // the menu bar, the docks, the status bar (section 20c)
      editorMotion.setUp();   // Draw a path (section 20b)
      editorTimeline.setUp();   // the animation panel (section 20d)
      editorCode.setUp();   // the Code tab (section 20e)
      // the name field of "+ Save as style" (section 20): Cancel keeps the keyboard in it (its change would save the name);
      // Esc, or leaving it empty, closes it
      element.addEventListener('mousedown', event => { if (event.target.closest('[data-action="text-style-cancel"]')) event.preventDefault(); });
      element.addEventListener('focusout', event => {
        if (!event.target.matches('[data-tool-field="newTextStyle"]') || event.target.value.trim()) return;
        setTimeout(() => {
          if (!editorLayers.namingStyle) return;
          editorLayers.namingStyle = false;
          if (!element.querySelector('.editor-panel-body').contains(document.activeElement)) this.renderPanel();   // (another field you went to keeps its place)
        }, 0);
      });
      element.addEventListener('pointerdown', () => { this.escapeAt = 0; this.byKeyboard = false; }, true);   // (a click ends "press Esc again")
      // a field typed in since it got the keyboard or since its value went in: Ctrl+Z undoes its own typing (fieldUndoesItself)
      element.addEventListener('input', event => { if (event.target.matches('input, textarea')) this.fieldsTyped.add(event.target); }, true);
      ['change', 'focusin'].forEach(type => element.addEventListener(type, event => this.fieldsTyped.delete(event.target), true));
      element.querySelector('.editor-panel-body').addEventListener('change', event => this.onPanelChange(event));
      // Image sliders (Brightness, Contrast, Colour): the picture follows while you drag (the change on letting go is kept)
      element.querySelector('.editor-panel-body').addEventListener('input', event => { if (event.target.matches('input[type="range"][data-tool-field^="adjust-"]')) runSafely('adjust', () => editorTools.previewAdjust(event.target)); });
      // a section's heading folds or opens it (a click, or Enter / Space on it)
      element.querySelector('.editor-panel-body').addEventListener('click', event => { const head = event.target.closest('.editor-section-head'); if (head) this.toggleSection(head); });
      element.querySelector('.editor-panel-body').addEventListener('keydown', event => {
        const head = event.target.closest('.editor-section-head');
        if (head && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); event.stopPropagation(); this.toggleSection(head); }
      });
      // a tile of the transition picker (Slide tab): chooses that transition through the list, so it is one change
      // with the same undo step and preview
      // a theme of the gallery (All slides tab): used for the whole presentation at once
      element.querySelector('.editor-panel-body').addEventListener('click', event => {
        const theme = event.target.closest('[data-pick-theme]');
        if (!theme || !themeLibrary.colorsOf(theme.dataset.pickTheme)) return;
        const before = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();   // (named in the message: a click on it goes back)
        // (an undo step of its own: Ctrl+Z gives the theme before again)
        this.nextLabel = ui('editor.historyTheme', { name: theme.dataset.pickTheme });
        this.nextThemeChange = true;
        this.record();
        this.nextLabel = null;
        this.nextThemeChange = false;
        colorSettings.useTheme(theme.dataset.pickTheme);
        this.changed();   // (the file gets it when it is saved)
        this.renderPanel();
        const again = element.querySelector('.editor-panel-body [data-pick-theme="' + CSS.escape(theme.dataset.pickTheme) + '"]');
        if (again) again.focus({ preventScroll: true });
        showToast(ui('editor.themeUsed', { name: theme.dataset.pickTheme }) + (before && before !== theme.dataset.pickTheme ? ' ' + ui('editor.themeBack', { name: before }) : ''));
      });
      element.querySelector('.editor-panel-body').addEventListener('click', event => {
        const tile = event.target.closest('[data-pick-transition]');
        const list = tile && element.querySelector('.editor-panel-body [data-slide-field="transition"]');
        if (!list) return;
        const value = tile.dataset.pickTransition, focused = document.activeElement === tile;
        if (list.value === value) { editorLayers.previewTransition(); return; }   // (already chosen: no change, no undo step)
        list.value = value;
        list.dispatchEvent(new Event('change', { bubbles: true }));
        if (focused) {   // the panel is drawn again: the keyboard stays on the tiles
          const again = element.querySelector('.editor-panel-body [data-pick-transition="' + CSS.escape(value) + '"]');
          if (again) again.focus({ preventScroll: true });
        }
      });
      // leaving or reloading the page: a draft not written yet starts now; while it is still being written (the page
      // would end before the browser database finishes) the browser asks "Leave site?", also with the editor closed.
      // With the editor open and changes unsaved it always asks; with it closed a written draft keeps the changes.
      window.addEventListener('beforeunload', event => {
        runSafely('typing', () => editorCanvas.finishTyping());   // (words typed in the last 400 ms are written back first, so the draft and the question see them)
        if (this.draftPending) this.flushDraft();
        const writing = this.draftWrites > 0;
        if (writing || (this.dirty && (this.isOpen() || this.draftFailed))) { event.preventDefault(); event.returnValue = ''; }
      });
      // the page is hidden or left (another tab, the window closed): the latest change goes into the draft at once
      const draftNow = () => { if (this.draftPending) this.flushDraft(); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { runSafely('typing', () => { if (editorCanvas.typingRecorded) editorCanvas.writeBack(); }); draftNow(); } });   // (hidden: the typed words are written, typing goes on)
      window.addEventListener('pagehide', () => { runSafely('typing', () => editorCanvas.finishTyping()); draftNow(); });
    },
    runAction(action, button) {
      // while the slide plays on the canvas, a change first brings the still slide back (the playing copy is never written)
      if (editorTools.playStep >= 0 && !/^(play-|zoom-|view-|motion-|bar-animate$|bar-more$|bar-styles$|bar-align$|bar-appear$|slide-pace$|view-timeline$|code-run$|code-stop$|motion-mine-save$|motion-mine-export$|motion-mine-import$|motion-mine-remove$|morph-pair$|motion-orient$|select-path$|shortcuts$|close-dialog$|command-palette$|pin-)/.test(action)) editorTools.stopPlaying();
      // the name of the undo step this button makes (History list): its text, or its title when the text is only a sign (↑, +)
      const caption = button && (button.querySelector(':scope > span') || button);
      const text = caption ? caption.textContent.replace(/[▶■↑↓]/g, '').replace(/\s+/g, ' ').trim() : '';
      this.nextLabel = button ? (historyLabel(text.length >= 3 ? text : String(button.getAttribute('title') || text).replace(/\s*\(.*?\)\s*$/, '')) || null) : null;
      // (no button: a key or a command: its name in the menus, e.g. "Delete", "Duplicate", never just "Change")
      if (!this.nextLabel) { const command = editorCommands.commandById(action); if (command) this.nextLabel = historyLabel(ui(command[1]).replace(/…$/, '')); }
      try { this.runActionNamed(action, button); } finally { this.nextLabel = null; }
    },
    runActionNamed(action, button) {
      const actions = {
        undo: () => this.undo(), redo: () => this.redo(), play: () => this.playFromHere(), 'export-pdf': () => this.exportPdf(), 'print-handout': () => this.exportPdf(true),
        settings: () => settingsPanel.open(), save: () => this.save(), 'save-as': () => this.saveAs(), new: () => this.openNewDialog(), 'new-start': () => { this.closeDialog(); this.newPresentation(button.dataset.starter); },
        close: () => this.close(), 'add-slide': () => this.openTemplateDialog(), 'duplicate-slide': () => this.duplicateSlide(), 'duplicate-glide': () => this.duplicateSlide(true),
        'delete-slide': () => this.deleteSlide(), 'slide-up': () => this.moveSelectedBy(-1), 'slide-down': () => this.moveSelectedBy(1),
        'close-dialog': () => this.closeDialog(),
        'data-tables': () => editorTables.open(), 'data-unlink': () => editorTables.unlink(), 'block-make': () => editorBlocks.make(), 'block-update': () => editorBlocks.updateAll(), 'block-detach': () => editorBlocks.detach(), 'block-window': () => editorBlocks.open(),   // round 19B
        'command-palette': () => editorCommands.openPalette(),
        'export-clean': () => this.exportWithoutEditor(),
        'export-no-presenter': () => this.exportWithout({ presenter: true }),
        'export-slides-only': () => exportScope.open(),   // Save a copy with the slides only…: which slides first (round 16B)
        'add-template': () => {
          const source = button.dataset.template === '' ? this.blankSlide() : this.templateScenes().find(scene => scene.getAttribute('data-name') === button.dataset.template);
          if (source) layoutFinder.used(button.dataset.template);   // (+ Slide › Recent)
          if (source && this.layoutChange) this.changeLayout(source);   // Change layout…: this slide in that layout
          else if (source) this.addSlide(source);
        },
        'change-layout': () => this.openTemplateDialog(true),
        'outline-slides': () => outlineSlides.open(),   // Slide › Slides from an outline…
        'replace-logo': () => editorCanvas.pickFile('image/*', file => editorCanvas.replaceLogo(file)),
        'talk-versions': () => editorRoutes.open(),   // All slides › Talk versions…
      };
      if (actions[action]) runSafely('editor: ' + action, actions[action]);
      else if (!editorTools.runAction(action, button) && !editorLayers.runAction(action, button) && !editorMotion.runAction(action, button) && !editorCommands.runAction(action, button) && !editorCode.runAction(action)) editorCanvas.runAction(action, button);
    },
    renderAll() {
      if (!this.element || !this.model) return;
      // (the slides on the canvas show the fonts chosen for all slides: the live deck gets the model's two marks)
      ['data-font-headings', 'data-font-text', 'data-text-scale'].forEach(name => { const value = this.model.getElementById('deck').getAttribute(name); if (value) deck.setAttribute(name, value); else deck.removeAttribute(name); });
      this.renderStatus();
      runSafely('languages', () => editorLanguages.renderBar());   // the language switcher, and the Translations window (round 25A)
      this.renderSlideList();
      editorCanvas.render(this.selected);
      this.renderPanel();
      editorMotion.restoreScrub();   // a redraw after a change keeps the slide at the playhead (section 20b)
      editorCommands.showHint();   // an empty slide says how to start (section 20c)
      if (this.overviewOpen()) editorLayers.openOverview({ redraw: true });   // after a move, undo or redo: the overview shows the new order
      if (editorRoutes.isOpen()) editorRoutes.render();   // the Talk versions window too
      if (mediaInventory.isShown()) mediaInventory.render();   // and the Pictures and media window (after an undo or redo it shows the files as they are now)
      if (editorTables.isOpen()) editorTables.render();   // the Data tables window and the Reusable blocks window (round 19B)
      if (editorBlocks.isOpen()) editorBlocks.render();
    },
    renderStatus() {
      if (!this.element) return;
      this.element.querySelector('.editor-file').textContent = currentFileName();
      this.element.querySelector('.editor-status').textContent = this.saving ? ui('editor.statusSaving') : this.dirty ? ui(this.draftFailed ? 'editor.statusDraftFailed' : 'editor.statusUnsaved') : ui(this.draftsOff ? 'editor.statusDraftsOff' : 'editor.statusSaved');
      this.element.querySelector('.editor-status').classList.toggle('is-unsaved', this.dirty);
      if (this.isOpen()) document.title = (this.dirty ? '● ' : '') + currentFileName() + ' — ' + ui('editor.title');   // as a desktop program's window
      this.element.querySelector('[data-action="undo"]').disabled = !this.history.length;
      this.element.querySelector('[data-action="redo"]').disabled = !this.future.length;
      this.element.dataset.undoSteps = this.history.length;   // (how many undo steps there are: lets a test see whether an action changed the work)
    },

    /* ---- The slide list (left) ---- */
    setUpSlideList() {
      const list = this.element.querySelector('.editor-slide-list');
      let dragged = null;
      // a click on a slide gives the keyboard back to the editor's keys (as before); only F6 puts it in the list
      list.addEventListener('click', event => { if (event.detail && list.contains(document.activeElement)) document.activeElement.blur(); }, true);
      // with the keyboard in the list (F6): ↑ ↓ Home End choose a slide, Enter goes to that slide
      list.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || !event.target.matches('li[data-index]')) return;
        const scenes = this.modelScenes(), index = scenes.indexOf(this.selected);
        const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: scenes.length - 1 }[event.key];
        if (next !== undefined) {
          event.preventDefault();
          event.stopPropagation();   // (not also: move the selected element)
          if (scenes[next] && next !== index) this.select(scenes[next]);
        } else if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          this.focusRegion(0);
        }
      });
      list.addEventListener('click', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        const scene = this.modelScenes()[Number(item.dataset.index)];
        // Ctrl+click or Shift+click: several slides picked (with the open one), for "Use on the selected slides"
        if ((event.ctrlKey || event.metaKey || event.shiftKey) && scene && this.selected) {
          this.slidePicks = this.slidePicks || new Set();
          if (!this.slidePicks.size) this.slidePicks.add(this.selected.getAttribute('data-name'));
          const name = scene.getAttribute('data-name');
          if (this.slidePicks.has(name) && scene !== this.selected) this.slidePicks.delete(name); else this.slidePicks.add(name);
          this.renderSlideList();
          this.renderPanel();
          showToast(ui('editor.slidesPicked', { count: this.slidePicks.size }));
          return;
        }
        this.slidePicks = null;
        this.select(scene);
      });
      list.addEventListener('dragstart', event => {
        const item = event.target.closest('li[data-index]');
        if (!item) return;
        dragged = this.modelScenes()[Number(item.dataset.index)];
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.dataset.index);
      });
      list.addEventListener('dragover', event => {
        const item = event.target.closest('li[data-index]');
        if (!dragged || !item) return;
        event.preventDefault();
        list.querySelectorAll('.is-drop-before').forEach(other => other.classList.remove('is-drop-before'));
        item.classList.add('is-drop-before');
      });
      list.addEventListener('dragover', event => { if (dragged && !event.target.closest('li[data-index]')) event.preventDefault(); });   // below the last slide: to the end
      list.addEventListener('drop', event => {
        const item = event.target.closest('li[data-index]');
        list.querySelectorAll('.is-drop-before').forEach(other => other.classList.remove('is-drop-before'));
        if (!dragged) return;
        event.preventDefault();
        const all = this.modelScenes();
        const target = item ? all[Number(item.dataset.index)] : null;
        const staysPut = target === dragged || all[all.indexOf(dragged) + 1] === target || (!target && all[all.length - 1] === dragged);
        if (!staysPut) this.moveSlide(dragged, target);
        dragged = null;
      });
      list.addEventListener('dragend', () => { dragged = null; });
    },
    renderSlideList() {
      const list = this.element.querySelector('.editor-slide-list');
      const hadKeyboard = list.contains(document.activeElement);   // (drawn again: the keyboard stays on the open slide)
      const assets = this.modelAssets();
      // a slide that did not change keeps its picture (only the slide that changed is built again); other files: all again
      const assetsBlock = this.model.getElementById('deckAssets'), assetsText = assetsBlock ? assetsBlock.textContent : '';
      if (!this.listPictures || this.listPicturesAssets !== assetsText) { this.listPictures = new Map(); this.listPicturesAssets = assetsText; }
      if (!list.hasFitWatch) {   // (one listener for all lines, in the capture phase: the event does not bubble; the cover title of a line is fitted when the line comes into view)
        list.hasFitWatch = true;
        list.addEventListener('contentvisibilityautostatechange', event => { if (!event.skipped && event.target.parentElement === list) fitListPicture(event.target); }, true);
      }
      const livePictures = new Set(), items = [], freshStages = [];
      this.modelScenes().forEach((scene, index) => {
        const selected = scene === this.selected, picked = !!this.slidePicks && this.slidePicks.has(scene.getAttribute('data-name'));
        const markup = scene.outerHTML;
        // (kept by the slide's name, not the slide's element: Undo and Redo make every slide a new element, and no picture has to be built again for them; round 30A)
        const pictureKey = scene.getAttribute('data-name') || '', repeated = livePictures.has(pictureKey);   // (two slides with one name: the second gets no kept picture)
        let picture = repeated ? null : this.listPictures.get(pictureKey);
        livePictures.add(pictureKey);
        // nothing changed in this slide's line (its slide, its number, selected or picked): the same line stays in the list
        if (picture && picture.item && picture.markup === markup && picture.index === index && picture.selected === selected && picture.picked === picked) {
          picture.item.classList.remove('is-drop-before', 'is-lifted');   // (marks of a drag that is over)
          items.push(picture.item);
          return;
        }
        const newCopy = !picture || picture.markup !== markup;   // (a line drawn again for another number keeps its picture, already fitted)
        if (newCopy) { picture = { markup, copy: editorCanvas.stillCopyOf(scene, assets) }; if (!repeated) this.listPictures.set(pictureKey, picture); }
        const item = document.createElement('li');
        item.dataset.index = index;
        item.draggable = true;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;   // one stop for Tab: the open slide (the arrows go on from it)
        item.classList.toggle('is-selected', selected);
        item.classList.toggle('is-picked', picked);
        item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
        const badges = (scene.hasAttribute('data-backup') ? '<span class="editor-badge" data-ui="editor.badgeBackup"></span>' : '') +
          (scene.hasAttribute('data-skip') ? '<span class="editor-badge" data-ui="editor.badgeSkipped"></span>' : '') +
          (scene.querySelector('[data-editor-note]') ? '<span class="editor-badge" data-ui="editor.badgeComments" data-ui-title="editor.badgeCommentsTooltip"></span>' : '') +
          (isScriptedSlide(scene) ? '<span class="editor-badge" data-ui="editor.badgeScripted"></span>' : '');
        item.innerHTML = '<span class="editor-slide-number">' + (index + 1) + '</span><div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div>' +
          '<span class="editor-slide-title">' + escapeHtml(editorLanguages.titleOf(scene) || scene.getAttribute('data-name')) + '</span>' + badges;
        const pictureStage = item.querySelector('.editor-thumb-stage');
        pictureStage.appendChild(picture.copy);
        freshStages.push(pictureStage);
        Object.assign(picture, { item, index, selected, picked });
        items.push(item);
      });
      // the list becomes these lines in this order: lines already in place are not touched (no new layout for them)
      items.forEach((item, position) => { if (list.children[position] !== item) list.insertBefore(item, list.children[position] || null); });
      while (list.children.length > items.length) list.lastElementChild.remove();
      this.listPictures.forEach((picture, pictureKey) => { if (!livePictures.has(pictureKey)) this.listPictures.delete(pictureKey); });
      applyInterfaceTexts(list);
      scaleSlideList(list, freshStages);
      const selectedItem = list.querySelector('.is-selected');
      if (selectedItem) selectedItem.scrollIntoView({ block: 'nearest' });
      if (hadKeyboard && selectedItem) selectedItem.focus({ preventScroll: true });
      if (editorFilmstrip.active()) runSafely('slide strip', () => editorFilmstrip.render());   // (an upright tablet: the row under the slide follows every change, only the changed slides' pictures are built again; round 26B)
    },
    /** F6 (Shift+F6 back) goes round the editor's parts, as in Office and Windows: 0 the slide, 1 the slide list,
        2 the panel. A part that is not on screen (a hidden dock) is skipped. A short note says where the keyboard is. */
    cycleRegion(back) {
      const active = document.activeElement;
      const now = active && active.closest('.editor-slides') ? 1 : active && active.closest('.editor-panel') ? 2 : 0;
      for (let step = 1; step <= 3; step++) {
        const region = (now + (back ? -step : step) + 3) % 3;
        if (this.focusRegion(region)) return;
      }
    },
    focusRegion(region) {
      const target = region === 1 ? this.element.querySelector('.editor-slide-list li[tabindex="0"]')
        : region === 2 ? this.element.querySelector('.editor-tabs button[aria-selected="true"]')
        : this.element.querySelector('.editor-canvas');
      if (!target || !target.getClientRects().length) return false;
      const dock = target.closest('.editor-dock');
      const sliding = !!dock && !editorCommands.layout[dock.dataset.dock] && !dock.classList.contains('is-open');
      if (sliding) editorCommands.openDock(dock.dataset.dock);   // a dock that only shows on hover: shown now
      // the slide area takes the keyboard only for F6 (always focusable, a click on the slide would take it: other code expects the page to keep it)
      if (region === 0) { target.tabIndex = -1; target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true }); }
      target.focus({ preventScroll: region !== 1 });
      if (document.activeElement !== target) {
        if (!sliding) return false;
        setTimeout(() => target.focus({ preventScroll: region !== 1 }), 160);   // (it becomes visible as it slides in: .14 s, css/13)
      }
      showToast(ui('editor.regionNow', { region: ui(['editor.regionSlide', 'editor.slides', 'editor.dockPanel'][region]) }));
      return true;
    },
    /** What has the keyboard in the panel, said so that the same control can be found after the panel is drawn
        again: its kind, its data-* attributes, which of the alike it is, and where it is in the panel. */
    focusSignature(body) {
      const active = document.activeElement;
      if (!active || active === body || !body.contains(active)) return null;
      const all = Array.from(body.querySelectorAll(PANEL_FOCUSABLE));
      const attributes = Array.from(active.attributes).filter(attribute => attribute.name.startsWith('data-') && !attribute.name.startsWith('data-ui')).map(attribute => [attribute.name, attribute.value]);
      const alike = element => element.tagName === active.tagName && attributes.every(([name, value]) => element.getAttribute(name) === value);
      return { tab: this.shownTab, alike, occurrence: all.filter(alike).indexOf(active), hasAttributes: attributes.length > 0 };
    },
    /** After the redraw (the same tab, the last thing done was a key): the same control gets the keyboard back. */
    restoreFocus(body, signature) {
      // (only for keyboard work: after a click the keyboard goes back to the slide's keys, as it always did)
      if (!signature || !this.byKeyboard || signature.tab !== this.panelTab || (document.activeElement && document.activeElement !== document.body && !body.contains(document.activeElement))) return;
      const matches = signature.hasAttributes ? Array.from(body.querySelectorAll(PANEL_FOCUSABLE)).filter(signature.alike) : [];
      const target = matches[signature.occurrence] || matches[0];
      if (target && !target.disabled) target.focus({ preventScroll: true });   // (gone: the keyboard goes back to the slide's keys, as before)
    },

    /* ---- Add a slide: a template, or an empty slide ---- */
    blankSlide() {
      const template = this.model.createElement('template');
      template.innerHTML = '<section class="scene" data-name="slide" data-title="' + escapeHtml(ui('editor.blankTitle')) + '" data-estimate="40">\n' +
        '      <div class="content">\n        <div class="eyebrow reveal" style="--order:0">' + escapeHtml(ui('editor.blankEyebrow')) + '</div>\n' +
        '        <h2 class="reveal" style="--order:1">' + escapeHtml(ui('editor.blankHeading')) + '</h2>\n      </div>\n    </section>';
      return template.content.firstElementChild;
    },
    /** File › Insert slides from another presentation… (also the Slide menu, Ctrl+K): another file made with this
        program (its .html) is read here, in this browser; its slides show as pictures, you click the ones you want, and
        they come in after this slide with their pictures, sounds and animations. One undo step. A look written for that
        file's own slides (CSS or code by slide name) does not come along: the dialog says so. */
    importSlides() {
      editorCanvas.pickFile('.html,.htm,text/html', file => file.text().then(html => this.openImportDialog(html, file.name)).catch(() => { this.closeDialog(); showToast(ui('editor.importUnreadable')); }));
    },
    openImportDialog(html, fileName) {
      const other = new DOMParser().parseFromString(html, 'text/html');   // (an inert document: nothing in it runs)
      // the other file is not trusted: each slide goes through the same cleaning as typed HTML (section 20e: no scripts,
      // frames, outside files or on… handlers), and its own slide code stays behind too; a file only on a picture, video or sound
      const scenes = Array.from(other.querySelectorAll('#stage > section.scene')).map(scene => {
        const result = editorCode.parseHtml(scene.outerHTML, 'slide');
        if (!result.node) return null;
        result.node.querySelectorAll('script').forEach(node => node.remove());
        [result.node, ...result.node.querySelectorAll('[data-asset], [data-asset-poster]')].forEach(node => {
          if (!node.matches('img, video, audio, source, track')) { node.removeAttribute('data-asset'); node.removeAttribute('data-asset-poster'); }
        });
        return result.node;
      }).filter(Boolean);
      if (!scenes.length) { showToast(ui('editor.importNone', { file: fileName })); return; }
      const assets = {};   // only files written in it (data: pictures, videos, sounds), never an address elsewhere
      Object.entries(readAssetsOf(other)).forEach(([path, value]) => { if (typeof value === 'string' && /^data:(?:(?:image|video|audio)\/|text\/vtt[;,])/i.test(value)) assets[path] = value; });
      const animationsBlock = other.getElementById('deckAnimations');
      const animations = {};
      Object.entries(parseJsonOr(animationsBlock && animationsBlock.textContent, {}) || {}).forEach(([name, definition]) => {
        const clean = editorMotion.cleanDefinition(definition);   // (within the limits of the animation editor)
        if (clean) animations[name] = clean;
      });
      const dialog = this.openDialog(ui('editor.importTitle', { file: fileName }));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'editor-import-bar';
      bar.innerHTML = '<p class="editor-note"></p><button class="editor-import-all"></button><button class="editor-import-go"></button>';
      bar.querySelector('p').textContent = ui('editor.importNote');
      grid.appendChild(bar);
      const chosen = new Set();
      const goButton = bar.querySelector('.editor-import-go'), allButton = bar.querySelector('.editor-import-all');
      const update = () => {
        goButton.textContent = ui('editor.importGo', { count: chosen.size });
        goButton.disabled = !chosen.size;
        allButton.textContent = ui(chosen.size === scenes.length ? 'editor.importClear' : 'editor.importAll');
        grid.querySelectorAll('[data-import-index]').forEach(button => button.setAttribute('aria-pressed', String(chosen.has(Number(button.dataset.importIndex)))));
      };
      scenes.forEach((scene, index) => {
        const button = document.createElement('button');
        button.dataset.importIndex = index;
        button.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span></span>';
        button.querySelector('span').textContent = (index + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name') || '');
        runSafely('import picture', () => button.querySelector('.editor-thumb-stage').appendChild(editorCanvas.stillCopyOf(scene, assets)));
        button.addEventListener('click', () => { if (chosen.has(index)) chosen.delete(index); else chosen.add(index); update(); });
        grid.appendChild(button);
      });
      allButton.addEventListener('click', () => { if (chosen.size === scenes.length) chosen.clear(); else scenes.forEach((scene, index) => chosen.add(index)); update(); });
      goButton.addEventListener('click', () => {
        const picked = scenes.filter((scene, index) => chosen.has(index));
        this.closeDialog();
        this.insertForeignSlides(picked, assets, animations, other);
      });
      update();
      scaleThumbnails(grid);
    },
    /** The chosen slides of another file, after this slide, in their order: their files (pictures, videos, sounds) and
        animations come along; a name that is taken here by another file or animation gets a new one. */
    insertForeignSlides(picked, foreignAssets, foreignAnimations, foreignDocument) {
      if (!picked.length) return;
      let first = null;
      this.nextLabel = ui('editor.historyImport', { count: picked.length });
      this.edit(() => {
        const assets = this.modelAssets(), definitions = this.animations();
        let after = this.selected, assetsChanged = false, animationsChanged = false;
        const names = new Map(), inserted = [];   // the other file's slide names -> their names here (a taken name changes)
        picked.forEach(source => {
          const scene = this.insertSlide(source, after);
          names.set(source.getAttribute('data-name'), scene.getAttribute('data-name'));
          inserted.push(scene);
          [scene].concat(Array.from(scene.querySelectorAll('*'))).forEach(node => ['data-asset', 'data-asset-poster', 'data-asset-background', 'data-narration', 'data-narration-captions'].forEach(attribute => {
            const path = node.getAttribute(attribute);
            if (!path || !hasOwn(foreignAssets, path) || assets[path] === foreignAssets[path]) return;
            const name = hasOwn(assets, path) ? addAsset(assets, foreignAssets[path], path.replace(/^img\//, '').replace(/\.[^.]+$/, '')) : path;
            assets[name] = foreignAssets[path];
            node.setAttribute(attribute, name);
            assetsChanged = true;
          }));
          [scene].concat(Array.from(scene.querySelectorAll('[data-animation]'))).forEach(node => {
            const name = node.getAttribute('data-animation');
            if (!name || !hasOwn(foreignAnimations, name)) return;
            const definition = foreignAnimations[name];
            let target = name;
            for (let n = 2; hasOwn(definitions, target) && JSON.stringify(definitions[target]) !== JSON.stringify(definition); n++) target = name + '-' + n;
            if (!hasOwn(definitions, target)) { definitions[target] = definition; animationsChanged = true; }
            node.setAttribute('data-animation', target);
          });
          first = first || scene;
          after = scene;
        });
        // links between them (an agenda, a button to a slide) follow the new names; to a slide that did not come: gone
        inserted.forEach(scene => [scene, ...scene.querySelectorAll('[data-goto], [data-until]')].forEach(node => ['data-goto', 'data-until'].forEach(attribute => {
          const target = node.getAttribute(attribute);
          if (target === null) return;
          if (names.has(target)) node.setAttribute(attribute, names.get(target)); else node.removeAttribute(attribute);
        })));
        if (assetsChanged) writeAssetsOf(this.model, assets);
        if (animationsChanged) this.saveAnimations(definitions);
        runSafely('data tables', () => editorTables.bringAlong(inserted, foreignDocument));   // the data tables and reusable blocks the slides use (round 19B)
        runSafely('languages', () => editorLanguages.bringAlong(inserted, foreignDocument));   // the languages their texts are translated into
      }, { render: false });
      this.nextLabel = null;
      this.select(first);
      showToast(ui('editor.imported', { count: picked.length }));
    },
    openTemplateDialog(changing) {
      if (changing && this.selected && isScriptedSlide(this.selected)) { showToast(ui('editor.scriptedNoLayout')); return; }
      this.layoutChange = !!changing;   // Change layout… (the same window: this slide gets the chosen layout)
      const dialog = this.openDialog(ui(changing ? 'editor.chooseNewLayout' : 'editor.chooseTemplate'), { fixed: true });   // the same window also shows the editor keys and the overview
      const grid = dialog.querySelector('.editor-template-grid');
      const assets = this.modelAssets();
      grid.innerHTML = '';
      grid.classList.add('is-layouts');
      const pictures = new Map();   // layout button -> what its picture is made from, until it is built
      let seq = 0;   // the tiles' first order (a search or Recent puts them in DOM order by rank, then by this)
      // one tile a layout: the layout itself is the Add button (its picture and name); ▶ Preview and ☆ Favourite are
      // buttons of their own beside it, over the picture's corners, each with its own name (layoutFinder, layoutPreview)
      const add = (scene, name, label) => {
        const tile = document.createElement('div');
        tile.className = 'layout-tile';
        tile.seq = seq++;
        const button = document.createElement('button');
        button.dataset.action = 'add-template';
        button.dataset.template = name;
        button.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span></span>';
        button.querySelector('span').textContent = label;
        button.setAttribute('aria-label', ui(changing ? 'editor.layoutUseNamed' : 'editor.layoutAddNamed', { name: label }));   // (not the words of its picture)
        pictures.set(button, { scene, assets });   // (its picture is built when the tile comes near the visible part: mountPictures)
        button.insertAdjacentHTML('beforeend', '<i class="layout-add-pill" aria-hidden="true">' + escapeHtml(ui(changing ? 'editor.layoutUse' : 'editor.layoutAdd')) + '</i>');   // (every screen: the tile says what a click does; round 32A)
        tile.appendChild(button);
        tile.insertAdjacentHTML('beforeend', '<div class="layout-tile-tools"><button type="button" class="layout-preview-pill" aria-pressed="false" aria-label="' + escapeHtml(ui('editor.layoutPreviewTooltip', { name: label })) + '" title="' + escapeHtml(ui('editor.layoutPreviewTooltip', { name: label })) + '">' +
          '<em>' + escapeHtml(ui('editor.layoutPreview')) + '</em><em>' + escapeHtml(ui('editor.layoutPreviewStop')) + '</em></button></div>');
        layoutPreview.remember(button, scene);   // (hover or keyboard: its live preview)
        grid.appendChild(tile);
      };
      add(this.blankSlide(), '', ui('editor.blankSlide'));
      grid.lastChild.firstChild.dataset.category = 'basics';
      this.templateScenes().forEach(scene => {
        add(scene, scene.getAttribute('data-name'), (scene.getAttribute('data-title') || '').replace(/^Template: /, '').replace(/^./, letter => letter.toUpperCase()));
        grid.lastChild.firstChild.dataset.category = scene.getAttribute('data-category') || 'mine';
      });
      layoutFinder.load();   // (Favourites and Recent: layoutFinder)
      this.addCategoryTabs(grid);
      layoutFinder.setUp(grid);   // the search box and the stars
      layoutPreview.watch(grid, assets);   // (the tiles were scaled by the tabs just above and are again as they are built: mountPictures)
      this.mountPictures(grid, pictures);
    },
    /** + Slide: a layout's picture is built when its tile comes near the visible part of the list (the first 8 at once),
        not all 70 on opening. A search or a tab shows tiles: they are built then. */
    mountPictures(grid, pictures) {
      if (grid.pictureWatch) grid.pictureWatch.disconnect();
      grid.pictureWatch = null;
      const mount = (button, scaleLater) => {
        const wanted = pictures.get(button);
        if (!wanted) return;
        pictures.delete(button);
        const stage = button.querySelector('.editor-thumb-stage');
        stage.appendChild(editorCanvas.stillCopyOf(wanted.scene, wanted.assets));
        if (!scaleLater) scaleThumbnailsNow(button);   // (the tiles built together are scaled together by the caller: one layout, not one each)
      };
      grid.mountPicture = mount;   // (a live preview needs its picture too: layoutPreview.start)
      const tileOf = button => button.closest('.layout-tile') || button;
      const buttons = Array.from(pictures.keys());
      if (typeof IntersectionObserver !== 'function') { buttons.forEach(mount); return; }
      const firstTiles = buttons.filter(button => !button.hidden).slice(0, 8);   // (the first two rows now; the rest as the observer below sees them come near: round 30A)
      firstTiles.forEach(button => mount(button, true));
      if (firstTiles.length) scaleThumbnailsNow(firstTiles);
      const watch = grid.pictureWatch = new IntersectionObserver(entries => {
        const built = [];
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const button = entry.target.matches('button') ? entry.target : entry.target.querySelector('button[data-action="add-template"]');
          watch.unobserve(entry.target);
          if (button && pictures.has(button)) { mount(button, true); built.push(button); }
        });
        if (built.length) scaleThumbnailsNow(built);
      }, { root: grid, rootMargin: '300px 0px' });
      buttons.filter(button => pictures.has(button)).forEach(button => watch.observe(tileOf(button)));
    },
    /** The tabs over the layouts: All, then each category that has layouts (TEMPLATE_CATEGORIES); the last one chosen stays. */
    addCategoryTabs(grid) {
      const buttons = Array.from(grid.querySelectorAll('button[data-category]'));
      const used = TEMPLATE_CATEGORIES.filter(category => buttons.some(button => button.dataset.category === category));
      const tabs = document.createElement('div');
      tabs.className = 'editor-template-tabs';
      tabs.setAttribute('role', 'tablist');
      ['all'].concat(layoutFinder.TABS, used).forEach(category => {   // (Favourites and Recent: layoutFinder)
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.setAttribute('role', 'tab');
        tab.dataset.tab = category;
        const count = category === 'all' ? buttons.length : buttons.filter(button => layoutFinder.inTab(button, category)).length;
        tab.textContent = ui('editor.category.' + category) + ' ' + count;
        tab.hidden = !count;   // (Favourites and Recent only when they have layouts)
        tab.addEventListener('click', event => { event.stopPropagation(); show(category); });
        tabs.appendChild(tab);
      });
      // a narrow screen: the same choice as a labelled list (a row of tabs would be cut off there)
      const pick = document.createElement('label');
      pick.className = 'layout-category-pick';
      pick.innerHTML = '<span></span><select></select>';
      pick.querySelector('span').textContent = ui('editor.layoutCategoryPick');
      pick.querySelector('select').addEventListener('change', event => { tabs.dispatchEvent(new Event('click')); show(event.target.value); });   // (a click on the tabs ends a search first)
      tabs.drawPick = () => {
        const select = pick.querySelector('select');
        select.replaceChildren(...Array.from(tabs.querySelectorAll('[data-tab]')).filter(tab => !tab.hidden).map(tab => new Option(tab.textContent, tab.dataset.tab, false, tab.getAttribute('aria-selected') === 'true')));
      };
      const show = category => {
        if (category !== 'all' && !buttons.some(button => layoutFinder.inTab(button, category))) category = 'all';
        this.templateCategory = category;
        layoutPreview.stop();
        tabs.querySelectorAll('[data-tab]').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.tab === category)));
        buttons.forEach(button => { button.hidden = category !== 'all' && !layoutFinder.inTab(button, category); });
        layoutFinder.filter(grid, buttons, category);   // Recent in its order; the search box's matches
        buttons.forEach(button => { const tile = button.parentElement; if (tile.matches('.layout-tile')) tile.hidden = button.hidden; });   // (the tile is what the grid places)
        layoutFinder.arrange(grid, buttons);   // (in the order shown: Tab and the arrows agree) and one Tab stop
        tabs.drawPick();
        grid.scrollTop = 0;   // (a tab starts at its top)
        scaleThumbnails(grid);
      };
      grid.prepend(tabs);
      tabs.after(pick);
      tabs.pick = pick;
      tabs.showTab = show;   // (layoutFinder shows a tab again after a search or a star)
      show(this.templateCategory || 'all');
      editorTouch.updateCues(tabs);   // (a row that scrolls sideways on a phone: a fade where more is hidden)
    },
    /** The editor's window (layouts, keys, the overview of section 20): its title and button, scrolled to the top;
        the rest of the editor takes no clicks or Tab meanwhile. */
    openDialog(title, options) {
      editorNarration.replaced();   // (a recording in the Narration window ends when another window takes its place)
      layoutPreview.stop();   // (a layout's live preview ends with the window's old content)
      const dialog = this.element.querySelector('.editor-dialog');
      dialog.querySelector('#editorDialogTitle').textContent = title;
      if (!dialog.trapsTab) { dialog.trapsTab = true; dialog.addEventListener('keydown', event => { if (event.key === 'Tab') trapTab(dialog, event); }); }   // (Tab stays in the window, round 29B)
      const button = dialog.querySelector('[data-action="close-dialog"]');
      button.setAttribute('data-ui', options && options.done ? 'editor.done' : 'editor.cancel');   // the overview and the keys change nothing to cancel
      button.textContent = ui(button.getAttribute('data-ui'));
      dialog.querySelector('.editor-template-grid').classList.toggle('is-overview', !!(options && options.overview));
      dialog.querySelector('.editor-template-grid').classList.remove('is-layouts');   // (+ Slide adds it again: its tiles are what one column a line is for)
      dialog.querySelector('.editor-dialog-card').classList.toggle('is-fixed-size', !!(options && options.fixed));   // (+ Slide: the same size on every tab)
      dialog.querySelector('.editor-dialog-card').scrollTop = 0;
      dialog.querySelector('.editor-template-grid').scrollTop = 0;
      if (dialog.hidden) this.dialogReturn = focusReturn.take(dialog) || document.activeElement;   // (where the keyboard goes back to: the menu button when a menu command opened it)
      editorTouch.closeDrawers();   // (on a phone the window fills the screen)
      dialog.hidden = false;
      Array.from(this.element.children).forEach(child => { if (child !== dialog) child.inert = true; });
      // the keyboard in the window: its first choice (once the caller has filled it), else its button
      setTimeout(() => {
        if (dialog.hidden || dialog.contains(document.activeElement)) return;
        if (editorTouch.on) { button.focus({ preventScroll: true }); return; }   // (a tablet: no keyboard coming up by itself; the window's button takes the focus, so a screen reader goes in)
        const first = dialog.querySelector('.editor-template-grid :is(button, input, select, textarea, [tabindex="0"]):not([disabled])') || button;
        first.focus({ preventScroll: true });
      }, 0);
      return dialog;
    },
    closeDialog() {
      if (!this.element) return;
      layoutPreview.stop();
      const dialog = this.element.querySelector('.editor-dialog');
      dialog.hidden = true;
      this.layoutChange = false;   // (Change layout… cancelled: the next + Slide adds a slide again)
      dialog.querySelector('.editor-template-grid').classList.remove('is-overview');
      Array.from(this.element.children).forEach(child => { child.inert = false; });
      const back = this.dialogReturn;
      this.dialogReturn = null;
      const active = document.activeElement, lost = !active || active === document.body || dialog.contains(active);   // (Tab past the last control leaves the keyboard on the page: it comes back too)
      if (back && back.isConnected && back !== document.body && lost) back.focus({ preventScroll: true });
      else if (dialog.contains(active)) active.blur();
    },
    /** True while the overview (section 20) is open. */
    overviewOpen() { return !!this.element && !this.element.querySelector('.editor-dialog').hidden && this.element.querySelector('.editor-template-grid').classList.contains('is-overview'); },

    /* ---- The panel (right): the Slide and Presentation tabs; the Element tab is in section 18, Animations in 19 ---- */
    renderPanel() {
      if (this.keepPanel) return;   // (a number typed on a tablet goes in while its field keeps the keyboard: js 20f applyNumber)
      const body = this.element.querySelector('.editor-panel-body');
      if (this.panelTab === 'element' && !editorCanvas.selected) this.panelTab = 'slide';
      const focusBefore = this.focusSignature(body);
      this.element.querySelectorAll('.editor-tabs button').forEach(tab => {
        tab.classList.toggle('is-selected', tab.dataset.tab === this.panelTab);
        tab.setAttribute('aria-selected', String(tab.dataset.tab === this.panelTab));
        tab.tabIndex = tab.dataset.tab === this.panelTab ? 0 : -1;   // one Tab stop for the tabs; ← → go between them
        tab.disabled = tab.dataset.tab === 'element' && !editorCanvas.selected;
      });
      if (this.panelTab === 'element') body.innerHTML = editorCanvas.elementPanelHtml();
      else if (this.panelTab === 'animations') body.innerHTML = editorTools.animationsPanelHtml();
      else if (this.panelTab === 'layers') { body.innerHTML = editorLayers.panelHtml(); editorLayers.applyLayerFilter(body); }
      else if (this.panelTab === 'deck') body.innerHTML = this.deckPanelHtml();
      else if (this.panelTab === 'code') body.innerHTML = editorCode.panelHtml();   // section 20e
      else body.innerHTML = this.slidePanelHtml();
      runSafely('timeline', () => editorTimeline.render());   // the animation panel follows (section 20d)
      applyInterfaceTexts(body);
      if (['element', 'slide', 'deck'].includes(this.panelTab)) runSafely('panel sections', () => this.foldSections(body));
      // nothing selected: the first thing the panel says is how to start (not the slide's technical fields)
      // More text options (Style): opened or folded, it stays so for the next element (this visit)
      // (only a click on its line counts, not a panel or Ctrl+K opening it)
      body.querySelectorAll('details.editor-more-text > summary').forEach(summary => summary.addEventListener('click', () => { editorTools.moreTextOpen = !summary.parentElement.open; }));
      body.querySelectorAll('details.anim-pace > summary').forEach(summary => summary.addEventListener('click', () => { editorTools.paceOpen = !summary.parentElement.open; }));
      if (this.panelTab === 'slide' && !editorCanvas.selected) body.insertAdjacentHTML('afterbegin', '<p class="editor-start-hint">' + escapeHtml(ui('cmd.panelStartHint')) + '</p>');
      this.shownTab = this.panelTab;   // (the tab whose controls are in the panel now: focusSignature)
      this.restoreFocus(body, focusBefore);
      if (editorForm.on) runSafely('form view', () => editorForm.render());   // the form view follows every change (section 20g)
    },
    /** The panel's sections (a heading and what follows it, up to the next heading) fold away with a click on their
        heading (or Enter), as in Figma or Blender, so a long panel shows what you use. What you fold or open is
        remembered in this browser; the rare ones start folded (FOLDED_AT_FIRST), unless the element uses them. */
    foldSections(body) {
      const remembered = this.foldedSections(), selected = editorCanvas.selected;
      const FOLDED_AT_FIRST = {
        'editor.sectionAnimation': () => !(selected && selected.hasAttribute('data-animation')),
        'editor.sectionMorph': () => !(selected && selected.hasAttribute('data-morph')),
        'editor.sectionInsert': () => true,
        'editor.sectionLink': () => !(selected && (selected.hasAttribute('data-goto') || selected.hasAttribute('data-href'))),
        'editor.sectionMore': () => !(selected && (selected.hasAttribute('data-editor-name') || selected.hasAttribute('data-editor-note'))),
      };
      Array.from(body.querySelectorAll(':scope > h4')).forEach(head => {
        const key = head.getAttribute('data-ui') || head.textContent.trim();
        const section = document.createElement('div');
        section.className = 'editor-section';
        for (let node = head.nextSibling; node && !(node.nodeType === 1 && node.matches('h4'));) { const next = node.nextSibling; section.appendChild(node); node = next; }
        head.after(section);
        head.classList.add('editor-section-head');
        head.setAttribute('role', 'button');
        head.tabIndex = 0;
        head.dataset.section = key;
        this.setFolded(head, hasOwn(remembered, key) ? !!remembered[key] : !!(FOLDED_AT_FIRST[key] && FOLDED_AT_FIRST[key]()));
      });
    },
    setFolded(head, folded) {
      head.setAttribute('aria-expanded', String(!folded));
      if (head.nextElementSibling && head.nextElementSibling.matches('.editor-section')) head.nextElementSibling.hidden = folded;
    },
    foldedSections() {
      try { return JSON.parse(localStorage.getItem('presentation-editor.folded') || '{}') || {}; } catch (e) { return {}; }
    },
    /** A click on a section's heading: folds or opens it, and remembers that. */
    toggleSection(head) {
      const folded = head.getAttribute('aria-expanded') === 'true';
      this.setFolded(head, folded);
      const all = this.foldedSections();
      all[head.dataset.section] = folded;
      try { localStorage.setItem('presentation-editor.folded', JSON.stringify(all)); } catch (e) { /* not remembered */ }
    },
    /** Opens the folded section a field sits in (Ctrl+K found it there), without remembering it. */
    unfoldAround(control) {
      const details = control && control.closest('details');
      if (details && !details.open) details.open = true;   // (More text options)
      const section = control && control.closest('.editor-section');
      if (section && section.hidden && section.previousElementSibling) this.setFolded(section.previousElementSibling, false);
    },
    field(label, inputHtml, note) {
      return '<label class="editor-field"' + (note ? ' title="' + escapeHtml(note) + '"' : '') + '><span>' + escapeHtml(ui(label)) + '</span>' + inputHtml + (note ? '<small>' + escapeHtml(note) + '</small>' : '') + '</label>';
    },
    slidePanelHtml() {
      const scene = this.selected;
      if (!scene) return '';
      const scripted = isScriptedSlide(scene);
      const transition = scene.getAttribute('data-transition') || '';
      const kinds = ['', 'fade', 'zoom', 'rise', 'blur', 'flip', 'push', 'cover', 'uncover', 'wipe', 'circle', 'split', 'cube', 'none'];
      const labelOf = value => ui('editor.transition' + (value || 'slide').replace(/^./, c => c.toUpperCase()));
      const options = kinds.map(value => '<option value="' + value + '"' + (value === transition ? ' selected' : '') + '>' + escapeHtml(labelOf(value)) + '</option>').join('');
      // the transition picker: a small picture of each transition (an old slide A, a new slide B) that plays it while
      // the pointer is on it (css/13); a click chooses it, as the list above does
      const tiles = '<div class="transition-tiles" role="group" aria-label="' + escapeHtml(ui('editor.slideTransition')) + '">' + kinds.map(value =>
        '<button type="button" class="transition-tile" data-pick-transition="' + value + '" data-kind="' + (value || 'slide') + '" aria-pressed="' + (value === transition) + '" title="' + escapeHtml(labelOf(value)) + '">' +
        '<span class="tile-demo" aria-hidden="true"><i class="tile-old">A</i><i class="tile-new">B</i></span><span class="tile-name">' + escapeHtml(labelOf(value).replace(/\s*\(.*$/, '')) + '</span></button>').join('') + '</div>';
      return (scripted ? '<p class="editor-note is-warning">' + escapeHtml(ui('editor.scriptedNote')) + '</p>' : '') +
        this.field('editor.slideTitle', '<input data-slide-field="title" value="' + escapeHtml(editorLanguages.titleOf(scene)) + '">') +
        this.field('editor.slideName', '<input data-slide-field="name" value="' + escapeHtml(scene.getAttribute('data-name') || '') + '"' + (scripted ? ' disabled' : '') + '>', ui('editor.slideNameNote')) +
        // Layout: the layout and what the slide shows besides its own content
        '<h4 data-ui="editor.sectionSlideLayout"></h4>' +
        '<div class="editor-buttons"><button data-action="change-layout" data-ui="editor.changeLayout" data-ui-title="editor.changeLayoutTooltip"' + (scripted ? ' disabled' : '') + '></button></div>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="noFooter"' + (scene.hasAttribute('data-no-footer') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.noFooterHere')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="hideLogo"' + (scene.hasAttribute('data-hide-logo') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.hideLogoHere')) + '</span></label>' +
        // Timing and transition: the planned time, moving on by itself, the transition (▶ Preview sits on its list); the two
        // deck-wide actions are one menu button
        '<h4 data-ui="editor.sectionSlideTiming"></h4>' +
        this.field('editor.slideTime', '<input data-slide-field="estimate" value="' + escapeHtml(secondsToField(scene.getAttribute('data-estimate'))) + '">', ui('editor.slideTimeNote')) +
        this.field('editor.slideAdvance', '<input type="number" min="0" max="' + CONFIG.selfRunningMaxSeconds + '" step="1" data-slide-field="advance" placeholder="' + escapeHtml(ui('editor.slideAdvanceOff')) + '" value="' + escapeHtml(scene.getAttribute('data-advance') || '') + '">', ui('editor.slideAdvanceNote')) +
        '<div class="editor-transition-compact"><div class="editor-field editor-inline-pick"><span>' + escapeHtml(ui('editor.transitionPick')) + '</span><span class="inline-control"><select data-slide-field="transition" aria-label="' + escapeHtml(ui('editor.transitionPick')) + '">' + options + '</select>' +
        '<button type="button" data-action="preview-transition" data-ui="editor.previewTransition" data-ui-title="editor.previewTransitionTooltip"></button></span></div>' +
        this.field('editor.transitionSpeedPick', '<select data-slide-field="transitionSpeed">' + ['', 'fast', 'slow'].map(value => '<option value="' + value + '"' + (value === (scene.getAttribute('data-transition-speed') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.transitionSpeed_' + (value || 'normal'))) + '</option>').join('') + '</select>') + '</div>' +
        '<div class="editor-buttons"><button data-action="transition-gallery" aria-expanded="' + !!this.transitionGallery + '">' + escapeHtml(ui(this.transitionGallery ? 'editor.transitionGalleryHide' : 'editor.transitionGalleryShow')) + '</button>' +
        '<button data-action="apply-all-menu" aria-haspopup="menu" title="' + escapeHtml(ui('editor.applyToAllTooltip')) + '">' + escapeHtml(this.pickedSlides() ? ui('editor.applyToPicked', { count: this.pickedSlides().length }) : ui('editor.applyToAll')) + ' ▾</button></div>' +
        (this.transitionGallery ? tiles + '<p class="editor-note is-tip">' + escapeHtml(ui('editor.transitionTilesNote')) + '</p>' : '') +
        // In the talk
        '<h4 data-ui="editor.sectionSlideTalk"></h4>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="skip"' + (scene.hasAttribute('data-skip') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideSkip')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-slide-field="backup"' + (scene.hasAttribute('data-backup') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.slideBackup')) + '</span></label>' +
        editorRoutes.slideRowHtml(scene) +   // In versions: ☑ 10 min ☐ Workshop
        editorSpeakers.fieldHtml(scene) +    // Speaker of this chapter (round 27B)
        editorCues.fieldHtml(scene) +        // Production cues of this slide and the role of its speaker (round 34B)
        editorLesson.slideFieldHtml(scene) +   // Where extra help ends (round 33B)
        this.field('editor.slideNotes', '<textarea rows="8" data-slide-field="notes">' + escapeHtml(this.notesToText(scene)) + '</textarea>', ui('editor.slideNotesNote')) +
        editorTools.slideNotesHtml() +   // the notes for the editor on this slide
        editorTools.slideSectionHtml(scene) +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.slideHint')) + '</p>';
    },
    /** The themes as a gallery (All slides tab): each a small slide in its colours (its background, "Aa" in its text and
        accent colour, its four other colours as dots); a click uses it for the whole presentation (written into the file
        when it is saved, as Theme and colours… does). The one in use is marked. */
    /** The slides picked with Ctrl/Shift+click in the slide list (two or more, with the open one), or null. */
    pickedSlides() {
      if (!this.slidePicks || this.slidePicks.size < 2) return null;
      return this.modelScenes().filter(scene => this.slidePicks.has(scene.getAttribute('data-name')));
    },
    everySlideLabel(everyKey) {   // (everyKey: what it copies, "Same transition on every slide"; else "Use on every slide")
      const picked = this.pickedSlides();
      return picked ? ui('editor.useOnPicked', { count: picked.length }) : ui(everyKey || 'editor.useOnEverySlide');
    },
    themeGalleryHtml() {
      const names = themeLibrary.names().filter(name => name && themeLibrary.colorsOf(name) && !Array.isArray(themeLibrary.colorsOf(name)));   // (a broken saved theme: no tile)
      if (!names.length) return '';
      const active = colorSettings.hasOverrides() ? null : colorSettings.activeThemeName();
      const tile = name => {
        const colors = Object.assign({}, colorSettings.cssDefaults, themeLibrary.colorsOf(name) || {});
        const colour = token => (isHexColor(colors[token]) ? colors[token] : colorSettings.cssDefaults[token]) || 'transparent';
        return '<button type="button" class="theme-tile" data-pick-theme="' + escapeHtml(name) + '" aria-pressed="' + (name === active) + '" title="' + escapeHtml(name) + '">' +
          '<span class="theme-swatch" aria-hidden="true" style="background: ' + colour('--color-background') + '; color: ' + colour('--color-text') + '">' +
          '<b' + (typeof colors['--font-display'] === 'string' && /^[\w\s"',.-]+$/.test(colors['--font-display']) ? ' style="font-family: ' + escapeHtml(colors['--font-display']) + '"' : '') + '>A<span style="color: ' + colour('--color-accent') + '">a</span></b>' +
          ['--color-accent', '--color-teal', '--color-rose', '--color-violet'].map(token => '<i style="background: ' + colour(token) + '"></i>').join('') + '</span>' +
          '<span class="theme-name">' + escapeHtml(name) + '</span></button>';
      };
      return '<h4 data-ui="editor.sectionTheme"></h4><div class="theme-gallery">' + names.map(tile).join('') + '</div><p class="editor-note is-tip">' + escapeHtml(ui('editor.themeGalleryNote')) + '</p>';
    },
    deckPanelHtml() {
      const deckElement = this.model.getElementById('deck');
      const style = deckElement.getAttribute('style') || '';
      const valueOf = (name, fallback) => { const match = style.match(new RegExp(name + ':\\s*(\\d+)ms')); return match ? match[1] : fallback; };
      return this.field('editor.deckTitle', '<input data-deck-field="title" value="' + escapeHtml(this.model.title) + '">') +
        this.themeGalleryHtml() +
        '<h4 data-ui="editor.sectionFonts"></h4><div class="editor-row">' + ['fontHeadings', 'fontText'].map(field => {
          const current = deckElement.getAttribute(field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text') || '';
          return this.field(field === 'fontHeadings' ? 'editor.fontAllHeadings' : 'editor.fontAllText', '<select data-deck-field="' + field + '">' +
            DECK_FONTS.filter(([value]) => value !== (field === 'fontHeadings' ? 'display' : 'body')).map(([value, label]) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('') + '</select>');
        }).join('') + '</div>' +
        // the text of every slide bigger, for a large room (css/05: the slides' layout grows with it)
        this.field('editor.textScale', '<select data-deck-field="textScale">' + ['', 'bigger', 'biggest'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-text-scale') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.textScale_' + (value || 'normal'))) + '</option>').join('') + '</select>', ui('editor.textScaleNote')) +
        '<div class="editor-buttons"><button data-action="settings" data-ui="editor.themeButton"></button></div>' +
        // (the theme first, as people look for it here; then the footer, timing and progress line of all slides)
        '<h4 data-ui="editor.sectionDeckPlay"></h4>' +
        this.field('editor.deckStagger', '<input type="number" min="0" max="2000" step="10" data-deck-field="stagger" value="' + valueOf('--reveal-stagger', 130) + '">', ui('editor.deckStaggerNote')) +
        this.field('editor.progressLine', '<select data-deck-field="progressLine">' + ['', 'top', 'bottom'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-progress-line') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.progressLine_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.progressLineNote')) +
        '<label class="editor-check"><input type="checkbox" data-deck-field="loop"' + (deckElement.hasAttribute('data-loop') ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.deckLoop')) + '</span></label>' +
        this.field('editor.deckFooter', '<select data-deck-field="footer">' + ['', 'number', 'text', 'both'].map(value => '<option value="' + value + '"' + (value === (deckElement.getAttribute('data-footer') || '') ? ' selected' : '') + '>' + escapeHtml(ui('editor.footer_' + (value || 'none'))) + '</option>').join('') + '</select>', ui('editor.deckFooterNote')) +
        (['text', 'both'].includes(deckElement.getAttribute('data-footer')) ? this.field('editor.deckFooterText', '<input data-deck-field="footerText" value="' + escapeHtml(deckElement.getAttribute('data-footer-text') || '') + '">') : '') +
        this.field('editor.deckEnterDelay', '<input type="number" min="0" max="3000" step="10" data-deck-field="enterDelay" value="' + valueOf('--scene-enter-delay', 300) + '">', ui('editor.deckEnterDelayNote')) +
        editorRoutes.deckSectionHtml() +   // Talk versions
        editorLayers.logoPanelHtml() +
        mediaInventory.panelHtml() +   // Pictures and media… (round 12A)
        linkMap.panelHtml() +   // Links between slides… (round 19A)
        editorTables.panelHtml() +   // Data tables… and Reusable blocks… (round 19B)
        editorTools.findReplaceHtml() +
        editorTools.checkHtml() +   // ✓ Check the presentation
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.deckNote', { id: deckElement.getAttribute('data-deck-id') || '' })) + '</p>';
    },
    /** Speaker notes as text: one line per paragraph, "2: text" for a line of click step 2. */
    notesToText(scene) {
      const notes = scene.querySelector(':scope > .speaker-notes');
      if (!notes) return '';
      const inLanguage = editorLanguages.notesTextOf(notes);   // (another language shown: its translation of the notes, round 25A)
      if (inLanguage) return inLanguage.join('\n');
      return Array.from(notes.querySelectorAll('p, li')).map(line => (line.hasAttribute('data-note-step') ? line.getAttribute('data-note-step') + ': ' : '') + line.textContent.trim()).join('\n');
    },
    textToNotes(scene, text) {
      if (editorLanguages.writeNotes(scene, text)) return;   // (another language shown: the notes are its translation, round 25A)
      let notes = scene.querySelector(':scope > .speaker-notes');
      const lines = String(text).split('\n').map(line => line.trim()).filter(Boolean);
      if (!lines.length) { if (notes) notes.remove(); return; }
      if (!notes) {
        notes = this.model.createElement('aside');
        notes.className = 'speaker-notes';
        scene.append(this.model.createTextNode('  '), notes, this.model.createTextNode('\n    '));
        if (editorLanguages.code()) notes.setAttribute('data-tr-orig', '');   // (the canvas in another language: the notes made now are its translation, round 25A)
      }
      notes.textContent = '';
      lines.forEach(line => {
        const paragraph = this.model.createElement('p');
        const step = line.match(/^(\d+):\s*(.*)$/);
        if (step) paragraph.setAttribute('data-note-step', step[1]);
        paragraph.textContent = step ? step[2] : line;
        notes.appendChild(paragraph);
      });
    },
    onPanelChange(event) {
      const input = event.target;
      // a number outside what the field takes: it is kept within, and said (not corrected without a word)
      if (input.type === 'number' && input.value !== '' && ((input.min !== '' && Number(input.value) < Number(input.min)) || (input.max !== '' && Number(input.value) > Number(input.max))))
        showToast(ui('editor.numberKeptWithin', { min: input.min || '…', max: input.max || '…' }));
      const label = input.closest('.editor-field, .editor-check');   // the field's name names the undo step (History list)
      this.nextLabel = label ? historyLabel((label.querySelector('span') || label).textContent) : null;
      try { this.onPanelChangeNamed(event); } finally { this.nextLabel = null; }
    },
    onPanelChangeNamed(event) {
      const input = event.target;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // see runAction
      if (input.matches('textarea[data-code], select[data-code-snippet]')) { editorCode.onChange(input); return; }   // the Code tab (section 20e)
      if (input.matches('textarea[data-html]')) { editorCode.onHtmlChange(input); return; }
      if (input.matches('textarea[data-js], select[data-js-snippet]')) { editorCode.onJsChange(input); return; }
      const scene = this.selected;
      if (input.hasAttribute('data-route-slide') && scene) { editorRoutes.setSlide(Number(input.getAttribute('data-route-slide')), scene.getAttribute('data-name'), input.checked); return; }   // In versions (editorRoutes)
      if (input.dataset.slideField && scene) {
        const field = input.dataset.slideField;
        const value = input.type === 'checkbox' ? input.checked : input.value;
        if (field === 'name') {
          const name = String(value).trim().toLowerCase();
          const taken = name !== scene.getAttribute('data-name') && this.modelScenes().some(other => other.getAttribute('data-name') === name);
          if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || taken) { showToast(ui(taken ? 'editor.nameTaken' : 'editor.badName')); this.renderPanel(); return; }
          const oldName = scene.getAttribute('data-name');
          this.edit(() => {
            scene.setAttribute('data-name', name);
            this.renameLinks(oldName, name);
          }, { node: scene });
        } else if (field === 'estimate') {
          const seconds = parseMinutesSeconds(value);
          if (seconds === null) { showToast(ui('editor.badTime')); this.renderPanel(); return; }
          this.edit(() => scene.setAttribute('data-estimate', seconds), { node: scene });
          const times = storage.read(CONFIG.storageKeys.estimates) || {};
          if (hasOwn(times, scene.getAttribute('data-name'))) {   // the editor's time wins from now on
            delete times[scene.getAttribute('data-name')];
            storage.write(CONFIG.storageKeys.estimates, Object.keys(times).length ? times : null);
          }
        } else if (field === 'title') this.edit(() => editorLanguages.writeTitle(scene, value), { node: scene });
        else if (field === 'transitionSpeed') {
          this.edit(() => { if (['fast', 'slow'].includes(value)) scene.setAttribute('data-transition-speed', value); else scene.removeAttribute('data-transition-speed'); }, { node: scene });
          editorLayers.previewTransition();   // you see it at once (section 20)
        } else if (field === 'transition') {
          this.edit(() => { if (value) scene.setAttribute('data-transition', value); else scene.removeAttribute('data-transition'); }, { node: scene });
          editorLayers.previewTransition();   // you see it at once (section 20)
        }
        else if (field === 'advance') {   // Moves on by itself after … seconds (section 8)
          const seconds = Math.round(Number(value));
          this.edit(() => { if (seconds > 0) scene.setAttribute('data-advance', Math.min(seconds, CONFIG.selfRunningMaxSeconds)); else scene.removeAttribute('data-advance'); }, { node: scene });
        }
        else if (field === 'backup') { this.edit(() => scene.toggleAttribute('data-backup', value), { node: scene }); showToast(ui(value ? 'editor.backupOn' : 'editor.backupOff')); }
        else if (field === 'speaker') editorSpeakers.assign(scene, value);   // the chapter's speaker (round 27B)
        else if (field === 'cues') editorCues.assign(scene, value);   // the production cues of the slide (round 34B)
        else if (field === 'speakerRole') editorCues.assignRole(scene, value);   // the role of the speaker, for the broadcast overlay (round 34B)
        else if (field === 'rejoin') editorLesson.assignRejoin(scene, value);   // where extra help ends (round 33B)
        else if (field === 'skip') { this.edit(() => scene.toggleAttribute('data-skip', value), { node: scene }); this.renderAll(); }   // (its mark in the slide list)
        else if (field === 'hideLogo') this.edit(() => scene.toggleAttribute('data-hide-logo', value), { node: scene });
        else if (field === 'noFooter') this.edit(() => scene.toggleAttribute('data-no-footer', value), { node: scene });
        else if (field === 'notes') this.edit(() => this.textToNotes(scene, value), { node: scene });
      } else if (input.dataset.logoField) {
        editorLayers.setLogo(input);
      } else if (input.hasAttribute('data-copy-all')) {   // Copy to other slides: all of them, or none
        input.closest('.editor-copy-to').querySelectorAll('[data-copy-slide]').forEach(box => {
          box.checked = input.checked;
          if (input.checked) editorTools.copyToTicked.add(box.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(box.getAttribute('data-copy-slide'));
        });
      } else if (input.hasAttribute('data-copy-slide')) {   // (kept outside the panel: a redraw keeps the ticks)
        if (input.checked) editorTools.copyToTicked.add(input.getAttribute('data-copy-slide')); else editorTools.copyToTicked.delete(input.getAttribute('data-copy-slide'));
      } else if (input.dataset.deckField) {
        const field = input.dataset.deckField;
        if (field === 'title') { this.edit(() => { this.model.title = input.value; }); return; }
        const deckElement = this.model.getElementById('deck');
        if (field === 'loop') { this.edit(() => deckElement.toggleAttribute('data-loop', input.checked)); return; }   // self-running: after the last slide, the first again (section 8)
        if (field === 'fontHeadings' || field === 'fontText') {   // All slides › Fonts: every title, or all running text (css/05)
          const name = field === 'fontHeadings' ? 'data-font-headings' : 'data-font-text';
          this.edit(() => { if (DECK_FONTS.some(([value]) => value === input.value) && input.value) deckElement.setAttribute(name, input.value); else deckElement.removeAttribute(name); });
          return;
        }
        if (field === 'textScale') {   // All slides › Text size: bigger for a classroom or a large room
          this.edit(() => { if (['bigger', 'biggest'].includes(input.value)) deckElement.setAttribute('data-text-scale', input.value); else deckElement.removeAttribute('data-text-scale'); });
          editorCommands.checkOverflow();
          return;
        }
        if (field === 'progressLine') {   // a thin bar that grows with the talk (section 7)
          this.edit(() => { if (['top', 'bottom'].includes(input.value)) deckElement.setAttribute('data-progress-line', input.value); else deckElement.removeAttribute('data-progress-line'); });
          return;
        }
        if (field === 'footer' || field === 'footerText') {   // a footer on every slide (section 7)
          const attribute = field === 'footer' ? 'data-footer' : 'data-footer-text', value = input.value.trim();
          this.edit(() => { if (value) deckElement.setAttribute(attribute, value); else deckElement.removeAttribute(attribute); });
          this.renderAll();
          return;
        }
        const property = field === 'stagger' ? '--reveal-stagger' : '--scene-enter-delay';
        const ms = clamp(parseInt(input.value, 10) || 0, 0, 3000);
        this.edit(() => {
          const rest = (deckElement.getAttribute('style') || '').split(';').map(part => part.trim()).filter(part => part && !part.startsWith(property));
          rest.push(property + ': ' + ms + 'ms');
          deckElement.setAttribute('style', rest.join('; '));
        });
      } else if (!editorTools.onPanelChange(event)) {
        editorCanvas.onPanelChange(event);
      }
    },

    fieldsTyped: new WeakSet(),   // panel fields typed in whose value has not gone in yet (a change event)
    /** True when Ctrl+Z / Ctrl+Y belong to the field that has the keyboard (its own typing), not to the editor's history:
        a text field typed in and not yet applied, or a slide text being typed in. Anything else (a field whose change went
        in, a list, a tick box, a slide text not typed in yet) undoes the editor's last change. */
    fieldUndoesItself(active, typing) {
      if (!typing || !active) return false;
      if (active.isContentEditable) return !active.closest('.editor-stage') || !!editorCanvas.typingRecorded;
      if (!active.matches('textarea, input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="url"], input[type="email"]')) return false;
      return this.fieldsTyped.has(active) || !this.element || !this.element.contains(active);
    },
    /* ---- Keys while the editor is open (section 9 sends every key here) ---- */
    onKeyDown(event) {
      this.byKeyboard = true;   // (renderPanel keeps the keyboard's place only for keyboard work)
      const active = document.activeElement;
      const typing = !!active && (active.isContentEditable || active.matches('input, textarea, select'));
      const withModifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (settingsPanel.isOpen()) {
        if (event.key === 'Escape') { event.preventDefault(); settingsPanel.close(); }
        else if (event.key === 'Tab') settingsPanel.keepFocusInside(event);
        else if (withModifier && key === 's') { event.preventDefault(); settingsPanel.close(); if (event.shiftKey) this.saveAs(); else this.save(); }
        return;
      }
      if (editorTimeline.onKey(event)) return;   // the animation panel: Delete removes the selected keyframe (section 20d)
      if (event.key === 'Enter' && active && active.matches('[data-tool-field="newTextStyle"]')) { event.preventDefault(); editorLayers.saveTextStyle(active.value); return; }   // the style's name: saved
      if (editorCommands.onKey(event, typing)) return;   // Ctrl+K or /: find an action; its window has the keyboard (section 20c)
      if (event.key === 'F6' && !withModifier && !event.altKey && this.element.querySelector('.editor-dialog').hidden) {   // F6: the next part of the editor
        event.preventDefault();
        if (typing && active.isContentEditable) editorCanvas.finishTyping();
        this.cycleRegion(event.shiftKey);
        return;
      }
      if (editorCommands.onAppKey(event, typing)) return;   // F5, F10, Ctrl+M, Ctrl+Shift+D (section 20c)
      if (editorTools.onMenuKey(event)) return;   // the right-click menu has the keyboard
      if (editorLayers.onHistoryKey(event)) return;   // so has the History list (section 20)
      if (this.element.querySelector('.editor-dialog').hidden && editorTools.onZoomKey(event)) return;
      if (withModifier && key === 's') {
        event.preventDefault();
        if (typing && active.closest('.editor-panel-body')) active.blur();   // what you just typed goes in first
        if (event.shiftKey) this.saveAs(); else this.save();
        return;
      }
      if (withModifier && !event.altKey && (key === 'z' || key === 'y') && !this.fieldUndoesItself(active, typing)) {
        event.preventDefault();
        if (key === 'y' || event.shiftKey) this.redo(); else this.undo();
        return;
      }
      // (the "press Esc again" question only holds for the very next key: any other key, or an Esc used for something else, ends it)
      const escapeArmed = event.key === 'Escape' && this.escapeAt && Date.now() - this.escapeAt < CONFIG.editor.escapeAgainMs;
      this.escapeAt = 0;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (editorTools.pickingColour) return;   // it cancelled the colour picker
        if (typing && active.closest('.editor-panel-body') && (editorTools.playStep >= 0 || editorMotion.playhead !== null)) active.blur();   // its value goes in before the panel is drawn again
        if (editorMotion.closeEase(true)) return;   // the easing window (section 20b)
        if (editorLayers.closeHistory()) return;   // the History list
        if (editorLayers.transitionPreview) { editorLayers.stopPreview(); return; }   // Esc ends the transition preview first
        if (editorMotion.drawing) { editorMotion.setDrawing(false); this.renderPanel(); }   // ✎ Draw a path off again
        else if (editorCommands.closeMenu()) { /* a menu of the menu bar closed */ }
        else if (editorTools.closeMenu()) { /* the right-click menu closed */ }
        else if (!this.element.querySelector('.editor-dialog').hidden) this.closeDialog();
        else if (editorMotion.recording || editorMotion.playhead !== null) editorTools.stopPlaying();   // Record and the paused slide (section 20b)
        else if (editorTools.playStep >= 0) editorTools.stopPlaying();
        else if (typing) { if (active.matches('[data-tool-field="newTextStyle"]')) active.value = ''; active.blur(); }   // Esc in the style name: no style
        else if (editorCanvas.selected) editorCanvas.selectElement(null);
        else if (escapeArmed) this.close();
        else { this.escapeAt = Date.now(); showToast(ui('editor.escapeAgain')); }   // (one Esc too many never closes the editor by surprise)
        return;
      }
      if (typing) return;
      if (!this.element.querySelector('.editor-dialog').hidden) return;
      if (editorTools.playStep >= 0 && !['Shift', 'Control', 'Alt', 'Meta', 'PageUp', 'PageDown', '?'].includes(event.key) && !(event.key === ' ' && editorLayers.canPan()) && !(key === 'g' && !withModifier && !event.altKey && !event.shiftKey)) editorTools.stopPlaying();   // see runAction (Space: pans; G: the grid)
      const onSlide = !active || active === document.body || active === this.element || this.element.querySelector('.editor-canvas').contains(active);
      // Shift+F10 or the menu key: the right-click menu of the selected element (nothing selected: of the slide), at its middle
      if ((event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !withModifier)) && editorCanvas.scene) {
        event.preventDefault();
        const target = editorCanvas.selected || editorCanvas.scene, box = target.getBoundingClientRect();
        editorTools.focusBeforePointer = null;
        editorTools.pointerDownAt = 0;
        editorTools.openMenu({ target, clientX: Math.round(box.left + Math.min(box.width / 2, 120)), clientY: Math.round(box.top + Math.min(box.height / 2, 80)), preventDefault() {} });
        return;
      }
      // Enter or F2 on a selected text: typing in it, the caret at the end (as F2 in Excel, Enter in PowerPoint)
      // (not the Enter that just finished a text: section 18 took it and gave the keyboard back)
      if ((event.key === 'Enter' || event.key === 'F2') && !event.defaultPrevented && !event.repeat && !withModifier && !event.altKey && !event.shiftKey && onSlide && editorCanvas.selected && editorTools.group.length <= 1) {
        const element = editorCanvas.selected;
        const host = element.isContentEditable ? element : element.querySelector('[contenteditable="true"]');
        if (host) {
          event.preventDefault();
          host.focus();
          const range = document.createRange();
          range.selectNodeContents(host);
          range.collapse(false);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          return;
        }
      }
      if (editorTools.onKey(event)) return;
      if (editorLayers.onKey(event)) return;
      if ((event.key === 'Delete' || event.key === 'Backspace') && editorCanvas.selected) {
        event.preventDefault();
        if (editorTools.group.length > 1) editorTools.deleteGroup(); else editorCanvas.runAction('delete');
        return;
      }
      const grouped = editorTools.group.length > 1;
      // Alt+← / →: turn a freely placed element 15° (Alt+Shift: 1°)
      if (event.altKey && !withModifier && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && editorCanvas.selected && !grouped && editorCanvas.isFree(editorCanvas.selected)) {
        event.preventDefault();
        editorCanvas.turnBy((event.key === 'ArrowLeft' ? -1 : 1) * (event.shiftKey ? 1 : 15));
        return;
      }
      if (event.key.startsWith('Arrow') && editorCanvas.selected && (grouped ? editorTools.group.some(item => editorCanvas.isFree(item)) || editorCanvas.groupLayoutMembers().length > 0 : editorCanvas.isFree(editorCanvas.selected))) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
        if (grouped) editorTools.nudgeGroup(delta); else editorCanvas.nudge(delta);
        return;
      }
      if (event.key === 'PageDown' || event.key === 'PageUp') {
        event.preventDefault();
        const list = this.modelScenes();
        const index = list.indexOf(this.selected) + (event.key === 'PageDown' ? 1 : -1);
        if (list[index]) this.select(list[index]);
      }
    },
  };

  /** What can have the keyboard in the panel (to find it again after a redraw: renderPanel). */
  const PANEL_FOCUSABLE = 'button, input, select, textarea, summary, a[href], [tabindex]:not([tabindex="-1"])';

  /** Every small slide picture in `container` scaled to the width of its box. */
  /** The categories of the layouts in + Slide, in their order (data-category on a template; none: mine). */
  const TEMPLATE_CATEGORIES = ['basics', 'text', 'numbers', 'diagrams', 'compare', 'media', 'audience', 'special', 'mine'];

  /* (the scale is set on the picture's stage itself: a fixed --thumb-scale in the CSS for that stage would win over one
     inherited from its box, and the slide would be cut off on the right instead of shrunk, e.g. in two columns on a phone.
     A list or grid that changes width, a drawer opening, a tab shown, a phone turned, scales its pictures again) */
  const thumbnailResize = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => entries.forEach(entry => { if (entry.target.matches('.editor-slide-list')) scaleSlideList(entry.target, [], true); else scaleThumbnailsNow(entry.target); })) : null;
  const watchedThumbnailLists = new WeakSet();
  function scaleThumbnailsNow(container) {
    const boxes = [];
    (Array.isArray(container) ? container : [container]).forEach(root => root.querySelectorAll('.editor-thumb').forEach(box => {   // (one container, or a list of them: + Slide scales the tiles it just built in one pass, round 30A)
      const stage = box.querySelector(':scope > .editor-thumb-stage');
      if (stage) boxes.push([stage, box.clientWidth]);   // (every width first, then the writes: the page is laid out once, not once a picture)
    }));
    boxes.forEach(([stage, width]) => { if (width > 0) stage.style.setProperty('--thumb-scale', width / CONFIG.stage.width); });   // (hidden: 0 wide; scaled once it shows)
    boxes.forEach(([stage, width]) => { if (width > 0) fitHeroTitles(stage); });   // (a cover title fits as on the slide)
  }
  function scaleThumbnails(container) {
    if (!container) return;
    scaleThumbnailsNow(container);
    if (thumbnailResize && !watchedThumbnailLists.has(container)) { watchedThumbnailLists.add(container); thumbnailResize.observe(container); }
  }

  /* ---- The pictures of the slide list (round 30A) ----
     All boxes of the list have one width, so ONE box is measured (reading every box would make the browser lay out the lines it
     skips while they are out of view: content-visibility in the editor CSS). Only the pictures built now are scaled; a changed
     width scales all again. A cover title is fitted when its line is first shown (contentvisibilityautostatechange). */
  const slideListWidths = new WeakMap();   // the list -> the box width its pictures were scaled for
  const fittedPictures = new WeakSet();   // the pictures (their copy of the slide) whose cover title is fitted; the mark sits on the picture, so a line drawn again for it (insert, delete, move, Undo) keeps it
  /** Scales the pictures in the slide list: `freshStages` are the ones built just now. The width is measured when it is not
      known yet or when `measure` is set (the list was resized: all pictures are scaled again); else the known width is used. */
  function scaleSlideList(list, freshStages, measure) {
    if (!list) return;
    let width = slideListWidths.get(list) || 0;
    if (measure || !width) {
      const box = list.querySelector('li.is-selected .editor-thumb') || list.querySelector('.editor-thumb');
      const measured = box ? box.clientWidth : 0;   // (hidden: 0 wide; scaled once it shows)
      if (measured > 0 && measured !== width) { width = measured; freshStages = list.querySelectorAll('.editor-thumb-stage'); slideListWidths.set(list, width); }
    }
    if (width > 0) freshStages.forEach(stage => stage.style.setProperty('--thumb-scale', width / CONFIG.stage.width));
    if (thumbnailResize && !watchedThumbnailLists.has(list)) { watchedThumbnailLists.add(list); thumbnailResize.observe(list); }
  }
  /** Fits the cover title of a slide-list line's picture, once, when the line is on screen. */
  function fitListPicture(item) {
    const stage = item.querySelector('.editor-thumb-stage'), picture = stage && stage.firstElementChild;
    if (picture && !fittedPictures.has(picture) && item.querySelector('.editor-thumb').clientWidth > 0) {
      fittedPictures.add(picture);
      fitHeroTitles(stage);
    }
  }

  /** Writes "SLIDE 03 · name" in the banner comment before every slide, so the numbers match the order. */
  /** A short name for an undo step ("Undone: …"): only the name of what was clicked (not its explanation after " · "),
      at most 48 characters, cut at a word. */
  function historyLabel(text) {
    let label = String(text || '').split(/ · | — |\n/)[0].replace(/\s+/g, ' ').trim();
    if (label.length > 48) label = label.slice(0, 48).replace(/\s+\S*$/, '') + '…';
    return label;
  }

  function renumberSlideBanners(documentNode) {
    const stageElement = documentNode.getElementById('stage');
    if (!stageElement) return;
    let number = 0;
    Array.from(stageElement.querySelectorAll(':scope > section.scene')).forEach(scene => {
      number++;
      let node = scene.previousSibling;
      while (node && node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) node = node.previousSibling;
      if (!node || node.nodeType !== Node.COMMENT_NODE || !/SLIDE/.test(node.data)) return;
      // keep any explanation lines after the first line of the banner
      const lines = node.data.split('\n');
      lines[0] = ' ==================== SLIDE ' + String(number).padStart(2, '0') + ' · ' + scene.getAttribute('data-name') + ' ====================' + (lines.length === 1 ? ' ' : '');
      node.data = lines.join('\n');
    });
  }
  /* ---- + Slide: a live preview of a layout ----
     Only the layout's ▶ Preview button plays it (round 32A: moving over the tiles keeps them still): its thumbnail plays a live copy with the
     entrance animations, the effects (build, enter, step) and the slide's clicks, one every 1.4 s; after the last one it
     holds 2 s and starts again. ■ Stop (or leaving the tile with the keyboard) puts the still thumbnail back. One at a time. The copy is a clone of
     the layout: the deck's own slides, the editor's model and the saved file are never touched. With reduced motion ▶ Preview shows the
     end state (every click shown) and does not play. */
  const layoutPreview = {
    scenes: new WeakMap(),   // layout button -> its slide in the editor's model
    button: null, box: null, holder: null, still: null, copy: null,
    waiting: null, timer: 0, step: 0, total: 0,
    assets: null,   // the presentation's pictures, read once when the window opens
    /** Remembers the model slide of a layout button. */
    remember(button, scene) { this.scenes.set(button, scene); },
    /** Listens (once per grid) to the pointer and the keyboard on the layout buttons; `assets`: the pictures for the copies. */
    watch(grid, assets) {
      this.assets = assets || null;
      if (grid.layoutPreviewWatched) return;
      grid.layoutPreviewWatched = true;
      const tileOf = node => node && node.closest && (node.closest('.layout-tile') || node.closest('button[data-action="add-template"]'));
      const buttonOf = event => { const tile = tileOf(event.target), button = tile && (tile.matches('button') ? tile : tile.querySelector('button[data-action="add-template"]')); return button && grid.contains(button) ? button : null; };
      // ▶ Preview plays the layout (again: stops it); a click anywhere else on the tile adds it (+ Add). Moving the pointer or the keyboard over the tiles plays nothing (round 32A)
      grid.addEventListener('click', event => {
        const pill = event.target.closest && event.target.closest('.layout-preview-pill');
        const button = pill && buttonOf(event);
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        if (this.button === button) { this.stop(); return; }
        this.stop();
        runSafely('layout preview', () => this.start(button));
      }, true);
      grid.addEventListener('focusout', event => { const button = buttonOf(event); if (button && !tileOf(button).contains(event.relatedTarget) && this.button === button) this.stop(); });
    },
    /** Starts the live copy in the button's thumbnail. */
    start(button) {
      const scene = this.scenes.get(button);
      const box = button.querySelector('.editor-thumb'), holder = box && box.querySelector('.editor-thumb-stage');
      if (!scene || !holder || !button.isConnected || button.hidden) return;
      const grid = button.closest('.editor-template-grid');
      if (grid && grid.mountPicture) grid.mountPicture(button);   // (+ Slide builds the pictures near the visible part only)
      this.button = button; this.box = box; this.holder = holder; this.still = holder.firstElementChild;
      (button.closest('.layout-tile') || button).classList.add('is-previewing');   // (its ▶ Preview says ■ Stop: css/13)
      const pill = button.parentElement.querySelector('.layout-preview-pill');
      if (pill) pill.setAttribute('aria-pressed', 'true');
      this.play(scene);
    },
    /** One round: a fresh live copy, its entrance and effects, then the clicks on their own. */
    play(scene) {
      this.endCopy();
      const copy = this.copy = this.liveCopyOf(scene);
      this.holder.replaceChildren(copy);
      this.box.classList.remove('still-slide');
      runEffects(copy, 'build');
      copy.querySelectorAll('[data-split]').forEach(element => runSafely('text by word', () => splitText(element)));
      copy.classList.add('is-active');
      forceReflow(copy);
      copy.classList.add('is-visible');   // the entrance animations start, as on the real slide
      copy.querySelectorAll('.shape[data-draw]').forEach(shape => runSafely('shape draw', () => measureShapeDraw(shape)));
      copy.querySelectorAll('[data-split="line"]').forEach(element => runSafely('text by line', () => numberLines(element)));
      animateCountUps(copy, false);
      runEffects(copy, 'enter', copy, effectInfo(false));
      this.step = 0;
      this.total = stepsOf(copy);
      if (motion.reduced) { this.show(this.total); return; }   // (reduced motion: the end state, all clicks shown, and nothing moves; ■ Stop puts the still back)
      this.show(0);
      this.timer = setTimeout(() => this.advance(), this.total ? 1800 : 3600);
    },
    /** A copy of the layout that plays: files in place, QR codes and charts drawn, no video playing, nothing to click. */
    liveCopyOf(scene) {
      const copy = document.importNode(scene, true);
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      resolveAssets(copy, this.assets || editor.modelAssets());
      copy.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
      copy.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
      copy.querySelectorAll('video').forEach(video => { video.removeAttribute('autoplay'); video.muted = true; });
      copy.inert = true;
      copy.setAttribute('aria-hidden', 'true');
      return copy;
    },
    /** Shows click `step`: the cue state (applyCueState: click items, dimming, effects' step), then its numbers counting up. */
    show(step) {
      const copy = this.copy;
      const { newlyShown } = applyCueState(copy, step, { live: true });   // (its effects had their enter in play())
      newlyShown.forEach(element => {
        if (!element.matches(SHOWN_BEFORE_CLICK) && (element.matches('.count-up') || element.querySelector('.count-up'))) runSafely('count-up', () => animateCountUps(element, false, true));
      });
    },
    /** The next click every 1.4 s; after the last one a hold of 2 s, then from the start. */
    advance() {
      if (!this.box || !this.box.isConnected) { this.stop(); return; }
      if (this.step >= this.total) { runSafely('layout preview', () => this.play(this.scenes.get(this.button))); return; }
      this.step++;
      runSafely('layout preview', () => this.show(this.step));
      this.timer = setTimeout(() => this.advance(), this.step >= this.total ? 2000 : 1400);
    },
    /** The live copy ends: its effects leave (timers, animation frames and canvases stop), its count-ups stop. */
    endCopy() {
      clearTimeout(this.timer);
      const copy = this.copy;
      this.copy = null;
      if (!copy) return;
      runEffects(copy, 'leave', copy);
      clearFocus(copy);
      copy.classList.remove('is-visible');   // (a running count-up stops with it)
    },
    /** Back to the still thumbnail; nothing keeps running. */
    stop() {
      clearTimeout(this.timer);
      this.waiting = null;
      if (!this.button) return;
      this.endCopy();
      if (this.holder && this.still) this.holder.replaceChildren(this.still);
      if (this.box) this.box.classList.add('still-slide');
      (this.button.closest('.layout-tile') || this.button).classList.remove('is-previewing');
      const pill = this.button.parentElement && this.button.parentElement.querySelector('.layout-preview-pill');
      if (pill) pill.setAttribute('aria-pressed', 'false');
      this.button = this.box = this.holder = this.still = null;
    },
  };
  /* ---- + Slide: find a layout (round 8A) ----
     A search box over the category tabs filters the layouts at once by their name, their category and the short task
     words in data-keywords on each template ("show a trend", "compare three options", "quote"). ☆ on a layout (or F on
     it) makes it a favourite; the last six layouts used are Recent. Both lists live in this browser (localStorage),
     never in the file. ↓ from the box goes to the layouts, arrows move between them, Enter adds the first match. */
  const layoutFinder = {
    TABS: ['favourites', 'recent'],
    RECENT_MAX: 6,
    STOP_WORDS: new Set(['a', 'an', 'the', 'and', 'or', 'of', 'to', 'for', 'in', 'on', 'with', 'my', 'our', 'your', 'i', 'we', 'want', 'need', 'show', 'make', 'some', 'about', 'this', 'that', 'slide', 'slides', 'layout', 'layouts', 'is', 'are', 'it']),
    favourites: [], recent: [],
    query: '', tabBeforeSearch: null,
    /** A list kept in this browser ('favourites' or 'recent'): layout names ('' = the empty slide). */
    read(kind) {
      try { const names = JSON.parse(localStorage.getItem('presentation-editor.layout-' + kind) || '[]'); return Array.isArray(names) ? names.filter(name => typeof name === 'string') : []; } catch (e) { return []; }
    },
    write(kind, names) {
      try { localStorage.setItem('presentation-editor.layout-' + kind, JSON.stringify(names)); } catch (e) { /* not remembered */ }
    },
    /** Reads both lists when + Slide opens; the search starts empty. */
    load() {
      this.favourites = this.read('favourites');
      this.recent = this.read('recent');
      this.query = '';
      this.tabBeforeSearch = null;
    },
    /** A layout was used (+ Slide or Change layout): first in Recent. */
    used(name) {
      const names = this.read('recent').filter(other => other !== name);
      names.unshift(name);
      this.recent = names.slice(0, this.RECENT_MAX);
      this.write('recent', this.recent);
    },
    /** True when the layout button belongs in the tab (a category, Favourites or Recent). */
    inTab(button, tab) {
      if (tab === 'favourites') return this.favourites.includes(button.dataset.template);
      if (tab === 'recent') return this.recent.includes(button.dataset.template);
      return button.dataset.category === tab;
    },
    /** The search box, the ☆ on every layout and the keys (after addCategoryTabs built the tabs). */
    setUp(grid) {
      const tabs = grid.querySelector('.editor-template-tabs');
      if (!tabs) return;
      const head = document.createElement('div');
      head.className = 'layout-finder';
      head.innerHTML = '<div class="layout-find-row"><input type="search" class="layout-find" autocomplete="off" spellcheck="false" enterkeyhint="go"><span class="layout-find-count" role="status"></span></div><p class="editor-note layout-find-none" hidden></p>';
      const input = head.querySelector('input');
      input.placeholder = ui('editor.layoutSearch');
      input.setAttribute('aria-label', ui('editor.layoutSearchLabel'));
      head.querySelector('.layout-find-none').textContent = ui('editor.layoutNoneFound');
      tabs.before(head);
      head.appendChild(tabs);
      if (tabs.pick) head.appendChild(tabs.pick);
      grid.querySelectorAll('button[data-action="add-template"]').forEach(button => {
        const tools = button.parentElement.querySelector('.layout-tile-tools');
        if (tools) tools.insertAdjacentHTML('beforeend', '<button type="button" class="layout-fav" aria-pressed="false"></button>');
        this.drawStar(button);
      });
      this.rove(grid);   // (the Favourite buttons exist now)
      input.addEventListener('input', () => this.search(grid, input.value));
      input.addEventListener('keydown', event => this.onSearchKey(event, grid, input));
      // a tab clicked: the search ends (before the tab shows its layouts)
      tabs.addEventListener('click', () => { if (this.query) { input.value = ''; this.query = ''; this.tabBeforeSearch = null; } }, true);
      if (grid.layoutFinderWatched) return;
      grid.layoutFinderWatched = true;   // (the window's grid is reused by other windows: these listen once and check)
      grid.addEventListener('click', event => {
        const star = event.target.closest && event.target.closest('.layout-fav');
        const button = star && star.closest('.layout-tile') && star.closest('.layout-tile').querySelector('button[data-action="add-template"]');
        if (!button || !grid.contains(button)) return;
        event.preventDefault();
        event.stopPropagation();   // (the star never adds the layout)
        this.toggle(grid, button);
      }, true);
      grid.addEventListener('keydown', event => this.onTileKey(event, grid));
      grid.addEventListener('focusin', event => {   // a tile (or one of its buttons) took the focus: it is the current one
        const tile = event.target.closest && event.target.closest('.layout-tile');
        const button = tile && tile.querySelector(':scope > button[data-action="add-template"]');
        if (button && grid.contains(button)) this.rove(grid, button);
      });
    },
    /** The star of one layout: filled when it is a favourite. */
    drawStar(button) {
      const star = button.parentElement && button.parentElement.querySelector('.layout-fav');
      if (!star) return;
      const on = this.favourites.includes(button.dataset.template);
      const name = (button.querySelector(':scope > span') || button).textContent;
      star.textContent = on ? '★' : '☆';
      star.classList.toggle('is-on', on);
      star.setAttribute('aria-pressed', String(on));
      star.setAttribute('aria-label', ui('editor.layoutFavouriteNamed', { name }));
      star.title = ui('editor.layoutFavourite');
    },
    /** ☆ / F: the layout becomes a favourite, or no longer is; the tabs follow. */
    toggle(grid, button) {
      const name = button.dataset.template;
      this.favourites = this.read('favourites');
      if (this.favourites.includes(name)) this.favourites = this.favourites.filter(other => other !== name);
      else this.favourites.push(name);
      this.write('favourites', this.favourites);
      this.drawStar(button);
      this.countTabs(grid);
      if (editor.templateCategory === 'favourites') this.reshow(grid, 'favourites');
    },
    /** Favourites and Recent: their counts, shown only when they have layouts. */
    countTabs(grid) {
      const buttons = Array.from(grid.querySelectorAll('button[data-action="add-template"]'));
      this.TABS.forEach(kind => {
        const tab = grid.querySelector('.editor-template-tabs [data-tab="' + kind + '"]');
        if (!tab) return;
        const count = buttons.filter(button => this.inTab(button, kind)).length;
        tab.textContent = ui('editor.category.' + kind) + ' ' + count;
        tab.hidden = !count;
      });
      const tabs = grid.querySelector('.editor-template-tabs');
      if (tabs && tabs.drawPick) tabs.drawPick();
    },
    /** Shows a tab again through addCategoryTabs (its `show`). */
    reshow(grid, tab) {
      const tabs = grid.querySelector('.editor-template-tabs');
      if (tabs && tabs.showTab) tabs.showTab(tab);
    },
    /** Typing in the box: all layouts are searched (the tab comes back when the box is emptied). */
    search(grid, value) {
      const query = value.trim();
      if (query && this.tabBeforeSearch === null) this.tabBeforeSearch = editor.templateCategory || 'all';
      this.query = query;
      if (query) this.reshow(grid, 'all');
      else { const back = this.tabBeforeSearch || 'all'; this.tabBeforeSearch = null; this.reshow(grid, back); }
    },
    /** The words of a text, simplified: small letters, no plural s ("charts" finds "chart"). */
    wordsOf(text) {
      return String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(word => (word.length > 3 && /[^s]s$/.test(word) ? word.slice(0, -1) : word));
    },
    /** True when a searched word fits a word of a layout: its start ("num" → "numbers"), or the same stem ("comparison" → "compare"). */
    fits(word, other) {
      if (other.startsWith(word)) return true;
      if (word.length < 5 || other.length < 5) return false;
      let same = 0;
      while (same < word.length && word[same] === other[same]) same++;
      return same >= 5 && same >= Math.min(word.length, other.length) - 2;
    },
    /** How well a layout fits the searched words: { matched: words found, points: name 3, task word 2, category 1 }. */
    score(button, words) {
      const scene = layoutPreview.scenes.get(button);
      const label = button.querySelector(':scope > span');
      const name = this.wordsOf((label ? label.textContent : '') + ' ' + (button.dataset.template || '').replace(/^template-/, ''));
      const keywords = this.wordsOf(scene && scene.getAttribute('data-keywords'));
      const category = this.wordsOf(button.dataset.category === 'mine' ? ui('editor.category.mine') : ui('editor.category.' + button.dataset.category) + ' ' + button.dataset.category);
      let matched = 0, points = 0;
      words.forEach(word => {
        const value = name.some(other => this.fits(word, other)) ? 3 : keywords.some(other => this.fits(word, other)) ? 2 : category.some(other => this.fits(word, other)) ? 1 : 0;
        if (value) { matched++; points += value; }
      });
      return { matched, points };
    },
    /** At the end of addCategoryTabs' show(tab): Recent in the order used; a search shows only the best matches, best first. */
    filter(grid, buttons, tab) {
      buttons.forEach(button => { button.rank = 0; });
      if (tab === 'recent') this.recent.forEach((name, index) => { const button = buttons.find(other => other.dataset.template === name); if (button) button.rank = index + 1; });
      const head = grid.querySelector('.layout-finder');
      const count = head && head.querySelector('.layout-find-count'), none = head && head.querySelector('.layout-find-none');
      const words = this.wordsOf(this.query).filter(word => !this.STOP_WORDS.has(word));
      if (!this.query || !words.length) {
        if (count) count.textContent = '';
        if (none) none.hidden = true;
        return;
      }
      const scores = buttons.map(button => this.score(button, words));
      const best = Math.max(0, ...scores.map(score => score.matched));
      let shown = 0;
      buttons.forEach((button, index) => {
        button.hidden = !best || scores[index].matched < best;   // (only the layouts that fit the most words)
        if (!button.hidden) { shown++; button.rank = 100 - scores[index].points; }
      });
      if (count) count.textContent = ui('editor.layoutFound', { count: shown });
      if (none) none.hidden = shown > 0;
      scaleThumbnails(grid);
    },
    /** The layouts shown, in the order on screen (rows, then left to right): the tiles are in that order in the DOM (arrange). */
    shownTiles(grid) {
      return Array.from(grid.querySelectorAll('button[data-action="add-template"]:not([hidden])'));
    },
    /** Puts the tiles in the DOM in the order they are shown (Recent as used, a search best match first, else as listed), so Tab
        and the arrows go the same way; only moves them when that order changed. */
    arrange(grid, buttons) {
      const tiles = buttons.map(button => button.parentElement).filter(tile => tile.matches('.layout-tile'));
      const rankOf = tile => tile.querySelector(':scope > button[data-action="add-template"]').rank || 0;
      const sorted = tiles.slice().sort((a, b) => rankOf(a) - rankOf(b) || a.seq - b.seq);
      const now = Array.from(grid.children).filter(node => node.matches('.layout-tile'));
      if (sorted.length !== now.length || sorted.some((tile, index) => tile !== now[index])) sorted.forEach(tile => grid.appendChild(tile));
      grid.currentTile = null;   // (a new list: the way in is its first tile)
      this.rove(grid);
    },
    /** One way into the tiles with Tab (roving tabindex): the current tile's Add, Preview and Favourite buttons are Tab stops, the
        other tiles' are not (they are reached with the arrows, which move the current tile). */
    rove(grid, preferred) {
      const tiles = this.shownTiles(grid);
      if (!tiles.length) return;
      const current = tiles.includes(preferred) ? preferred : tiles.includes(grid.currentTile) ? grid.currentTile : tiles[0];
      grid.currentTile = current;
      grid.querySelectorAll('.layout-tile').forEach(tile => {
        const on = tile.contains(current);
        tile.querySelectorAll(':scope > button, :scope > .layout-tile-tools > button').forEach(button => { button.tabIndex = on ? 0 : -1; });
      });
    },
    /** In the box: ↓ to the layouts, Enter adds the first one, Esc empties the box first. */
    onSearchKey(event, grid, input) {
      if (event.key === 'ArrowDown') {
        const first = this.shownTiles(grid)[0];
        if (first) { event.preventDefault(); first.focus(); }
      } else if (event.key === 'Enter' && !event.isComposing) {
        const first = this.shownTiles(grid)[0];
        event.preventDefault();
        if (first && input.value.trim()) first.click();
      } else if (event.key === 'Escape' && input.value) {
        event.preventDefault();
        event.stopPropagation();   // (the window stays open)
        input.value = '';
        this.search(grid, '');
      }
    },
    /** On a layout: arrows move (↑ from the top row: back to the box), Home/End, F makes it a favourite. */
    onTileKey(event, grid) {
      const tile = event.target.closest && event.target.closest('.layout-tile');
      const button = tile && tile.querySelector(':scope > button[data-action="add-template"]');   // (also from its Preview or Favourite button)
      if (!button || !grid.querySelector('.layout-finder') || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.toLowerCase() === 'f' && !event.shiftKey) { event.preventDefault(); this.toggle(grid, button); return; }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      const tiles = this.shownTiles(grid), index = tiles.indexOf(button);
      if (index < 0) return;
      event.preventDefault();
      let next = null;
      if (event.key === 'Home') next = tiles[0];
      else if (event.key === 'End') next = tiles[tiles.length - 1];
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') next = tiles[index + (event.key === 'ArrowRight' ? 1 : -1)];
      else {
        // ↑ ↓: the layout in the row above or below that is nearest across
        const box = button.getBoundingClientRect(), middle = box.left + box.width / 2, down = event.key === 'ArrowDown';
        const rows = tiles.map(tile => [tile, tile.getBoundingClientRect()]).filter(item => (down ? item[1].top > box.top + 4 : item[1].top < box.top - 4));
        if (rows.length) {
          const rowTop = down ? Math.min(...rows.map(item => item[1].top)) : Math.max(...rows.map(item => item[1].top));
          next = rows.filter(item => Math.abs(item[1].top - rowTop) <= 4).sort((a, b) => Math.abs(a[1].left + a[1].width / 2 - middle) - Math.abs(b[1].left + b[1].width / 2 - middle))[0][0];
        } else if (!down) next = grid.querySelector('.layout-find');
      }
      if (next) { next.focus(); if (next.scrollIntoView) next.scrollIntoView({ block: 'nearest' }); }
    },
  };

  /* ---- Slide › Slides from an outline… (round 8A) ----
     People paste an outline: "# " a chapter, "## " a slide title, "- " points, "> " a quote, a line with only a number
     and a label ("42% fewer errors") a big number, "notes:" speaker notes; other lines are points. Each block becomes
     a slide in a layout that fits it (a chapter divider, title and points, cards for 3-5 short points, numbers, a
     quote); the window lists them as you type, and Insert puts them after the selected slide as ONE undo step, with
     titles and planned times. At most MAX slides at once. */
  const outlineSlides = {
    MAX: 60,
    SECONDS: { chapter: 15, statement: 20, quote: 25, numbers: 30, cards: 40, points: 40 },
    text: '',   // what was typed (it comes back if the window is closed and opened again)
    /** Opens the window: the outline on the left, the slides it makes on the right. */
    open() {
      const dialog = editor.openDialog(ui('editor.outlineTitle'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="outline-box"><p class="editor-note is-tip outline-intro"></p><div class="outline-columns">' +
        '<textarea class="outline-text" spellcheck="true"></textarea>' +
        '<div class="outline-preview"><p class="outline-summary" role="status"></p><ol class="outline-list"></ol><p class="editor-note is-warning outline-warn" hidden></p></div></div>' +
        '<div class="editor-buttons outline-actions"><button type="button" class="is-primary outline-insert"></button></div></div>';
      const box = grid.querySelector('.outline-box'), textarea = box.querySelector('textarea'), go = box.querySelector('.outline-insert');
      box.querySelector('.outline-intro').textContent = ui('editor.outlineIntro');
      textarea.placeholder = ui('editor.outlinePlaceholder');
      textarea.setAttribute('aria-label', ui('editor.outlineTitle'));
      textarea.value = this.text;
      let result = null;
      const update = () => {
        this.text = textarea.value;
        result = this.parse(textarea.value);
        this.drawPreview(box, result);
        go.textContent = ui('editor.outlineInsert', { count: result.slides.length });
        go.disabled = !result.slides.length;
      };
      textarea.addEventListener('input', update);
      textarea.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && result && result.slides.length) { event.preventDefault(); this.insert(result.slides); } });   // Ctrl+Enter: Insert
      go.addEventListener('click', () => { if (result && result.slides.length) this.insert(result.slides); });
      update();
    },
    /** Inline marks out (**bold**, `code`, [text](link)), spaces tidied: the words of a line. */
    clean(text) {
      return String(text || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/(\*\*|__|`)/g, '').replace(/(^|\s)[*_]([^*_\s][^*_]*)[*_](?=\s|$|[.,;:!?])/g, '$1$2').replace(/\s+/g, ' ').trim();
    },
    /** "42% fewer errors", "$1.2M saved", "3x faster", "12,5% faster", ",5% faster" (a leading decimal sign), "-3% lower", "12 500 users" (a space as thousands sign): { text, prefix, value (as written),
        to, decimals, mark, group (read the way the slides read numbers: parseWrittenNumber), suffix, label }; else null. */
    numberOf(text) {
      const found = /^([€$£¥]?)\s?([-\u2212]?(?:\d(?:[\d.,]*\d)?(?:[ \u00a0\u202f]\d{3}(?!\d)(?:[.,]\d+)?)*|[.,]\d+))(%|[x×+]|[kKmMbB](?![a-zA-Z])|\s?bn(?![a-zA-Z]))?\s+(.+)$/u.exec(text);
      if (!found || !/\p{L}/u.test(found[4]) || found[4].length > 80) return null;
      const number = parseWrittenNumber(found[2]);
      if (!number.ok) return null;
      // "3 100 metre races": one digit, a space and three digits are a number only with a unit or a one-word label ("3 100 users"); else a 3 and words
      if (!found[1] && !found[3] && /^[-\u2212]?\d[ \u00a0\u202f]\d{3}$/.test(found[2]) && /\s/.test(found[4].trim())) return null;
      if (!found[1] && !found[3] && !number.decimals && !number.group && !number.negative) return null;   // a whole number with words and no unit ("2024 goals", "3 reasons why") is a sentence
      return { text, prefix: found[1], value: found[2].replace('\u2212', '-').replace(/[ \u00a0]/g, '\u202f'), to: String(number.value), decimals: number.decimals, mark: number.mark, group: number.group, suffix: (found[3] || '').trim(), label: found[4] };
    },
    /** The outline as slides: { slides: [{ kind, title, chapter, points, numbers, quote, source, notes, number }], total, capped, skipped }. */
    parse(text) {
      const slides = [];
      let chapter = '', chapters = 0, open = null, quote = null, last = null, skipped = 0, fence = '', comment = false;
      const pendingNotes = [];
      const start = title => { open = { kind: '', title, chapter, points: [], numbers: [], notes: pendingNotes.splice(0) }; slides.push(open); last = open; quote = null; return open; };
      String(text || '').split(/\r?\n/).forEach(raw => {
        const line = raw.trim();
        let found;
        // a fenced block (``` or ~~~ … the same mark again) and an HTML comment are no slide text: left out as a whole
        // (it closes only with a line of the same mark, at least as long, and nothing else: ```js or ``` text inside the block is code)
        if (fence) { if (new RegExp('^\\' + fence[0] + '{' + fence.length + ',}$').test(line)) fence = ''; skipped++; return; }
        if ((found = /^(`{3,}|~{3,})/.exec(line))) { fence = found[1]; skipped++; return; }
        if (comment) { if (line.includes('-->')) comment = false; skipped++; return; }
        if (line.startsWith('<!--') && !line.includes('-->')) { comment = true; skipped++; return; }
        if (!line) { quote = null; return; }   // (an empty line ends a quote)
        if ((found = /^notes?\s*:\s*(.*)$/i.exec(line))) {   // speaker notes: for the slide just made (none yet: the next one)
          const note = this.clean(found[1]);
          if (note) (last ? last.notes : pendingNotes).push(note);
          return;
        }
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) { open = null; quote = null; return; }   // a rule: the next lines start a new slide
        if (/^(```|~~~|<!--|-->|!\[)/.test(line) || !/[\p{L}\p{N}]/u.test(line)) { skipped++; return; }   // code fences, pictures, only signs
        if ((found = /^#\s+(.*)$/.exec(line))) {
          chapter = this.clean(found[1]);
          chapters++;
          last = { kind: 'chapter', title: chapter, chapter, number: chapters, points: [], numbers: [], notes: pendingNotes.splice(0) };
          slides.push(last);
          open = null; quote = null;
          return;
        }
        if ((found = /^#{2,6}\s+(.*)$/.exec(line))) { start(this.clean(found[1])); return; }
        if ((found = /^>\s?(.*)$/.exec(line))) {
          const words = this.clean(found[1]);
          if (!words) return;
          const source = /^(?:—|–|-{1,2}|~)\s*(.+)$/.exec(words);
          if (quote && source) { quote.source = source[1]; return; }
          if (quote) { quote.quote += ' ' + words; return; }
          // a quote takes the slide whose title came just before it; else it is a slide of its own
          if (!(open && open.kind === '' && !open.points.length && !open.numbers.length)) start('');
          open.kind = 'quote';
          open.quote = words;
          quote = open;
          open = null;
          return;
        }
        if (quote && (found = /^(?:—|–)\s*(.+)$/.exec(line))) { quote.source = this.clean(found[1]); return; }   // "— Name" under a quote: its source
        quote = null;
        const bullet = /^(?:[-*+•]|\d+[.)])\s+(.*)$/.exec(line);
        const words = this.clean(bullet ? bullet[1] : line);
        if (!words) { skipped++; return; }
        const number = !bullet && this.numberOf(words);
        if (!open) start('');   // points with no slide title before them: a slide of their own
        if (number && !open.points.length) open.numbers.push(number);
        else { open.points.push(...open.numbers.map(item => item.text), words); open.numbers = []; }   // (numbers among points are points)
      });
      slides.forEach(slide => this.decide(slide));
      const total = slides.length;
      return { slides: slides.slice(0, this.MAX), total, capped: total > this.MAX, skipped };
    },
    /** The layout of one slide, from what it holds (an untitled slide takes its first point, or the chapter, as title). */
    decide(slide) {
      if (slide.kind) return;
      if (slide.numbers.length > 4) { slide.points.unshift(...slide.numbers.map(item => item.text)); slide.numbers = []; }
      if (slide.numbers.length) { slide.kind = 'numbers'; return; }
      if (!slide.title && slide.points.length) slide.title = slide.points.length >= 2 || !slide.chapter ? slide.points.shift() : slide.chapter;
      if (!slide.points.length) slide.kind = 'statement';
      else if (slide.points.length >= 3 && slide.points.length <= 5 && slide.points.every(point => point.length <= 60)) slide.kind = 'cards';
      else slide.kind = 'points';
    },
    /** The slide's title (its name in the slide list): its title, else the start of its quote or its first number. */
    titleOf(slide) {
      const title = slide.title || (slide.kind === 'quote' ? slide.quote : slide.kind === 'numbers' ? slide.numbers[0].label : '') || ui('editor.outlineUntitled');
      return title.length > 60 ? title.slice(0, 60).replace(/\s+\S*$/, '') + '…' : title;
    },
    /** The list on the right: "12 slides, about 7 min", one line a slide, and what was left out. */
    drawPreview(box, result) {
      const summary = box.querySelector('.outline-summary'), list = box.querySelector('.outline-list'), warn = box.querySelector('.outline-warn');
      const seconds = result.slides.reduce((sum, slide) => sum + this.SECONDS[slide.kind], 0);
      summary.textContent = result.slides.length ? ui('editor.outlineSummary', { count: result.slides.length, minutes: Math.max(1, Math.round(seconds / 60)) }) : ui('editor.outlineEmpty');
      list.innerHTML = '';
      result.slides.forEach(slide => {
        const item = document.createElement('li');
        const extra = slide.kind === 'points' || slide.kind === 'cards' ? ui('editor.outlinePoints', { count: slide.points.length }) : slide.kind === 'numbers' ? ui('editor.outlineNumbers', { count: slide.numbers.length }) : '';
        item.innerHTML = '<b></b> <span></span>';
        item.querySelector('b').textContent = ui('editor.outlineKind.' + slide.kind);
        item.querySelector('span').textContent = this.titleOf(slide) + (extra ? ' + ' + extra : '') + (slide.notes.length ? ' · ' + ui('editor.outlineNotes') : '');
        const content = this.contentOf(slide);   // what goes on the slide, so a line read the wrong way shows before Insert
        if (content) { const words = document.createElement('small'); words.className = 'outline-content'; words.textContent = content; item.appendChild(words); }
        list.appendChild(item);
      });
      const warnings = [];
      if (result.capped) warnings.push(ui('editor.outlineCapped', { max: this.MAX, count: result.total }));
      if (result.skipped) warnings.push(ui('editor.outlineSkipped', { count: result.skipped }));
      warn.textContent = warnings.join(' ');
      warn.hidden = !warnings.length;
    },
    /** The words a slide gets besides its title: its points, its numbers as they will show, or its quote and source. */
    contentOf(slide) {
      const short = text => (text.length > 70 ? text.slice(0, 70).replace(/\s+\S*$/, '') + '…' : text);
      if (slide.kind === 'numbers') return slide.numbers.map(number => number.prefix + number.value + number.suffix + ' ' + short(number.label)).join(' · ');
      if (slide.kind === 'quote') return '“' + short(slide.quote) + '”' + (slide.source ? ' — ' + slide.source : '');
      if (slide.kind === 'points' || slide.kind === 'cards') return slide.points.slice(0, 6).map(point => '• ' + short(point)).join('  ') + (slide.points.length > 6 ? '  …' : '');
      return '';
    },
    /** One slide made from its layout (a copy of the template, texts filled in), ready for editor.insertSlide. */
    build(slide) {
      const LAYOUT = { chapter: 'template-section', statement: 'template-quote', quote: 'template-quote', numbers: 'template-stats', cards: 'template-cards', points: 'template-title-bullets' };
      const templates = editor.templateScenes();
      const template = templates.find(scene => scene.getAttribute('data-name') === LAYOUT[slide.kind]) || templates.find(scene => scene.getAttribute('data-name') === 'template-title-bullets');
      const scene = (template || editor.blankSlide()).cloneNode(true);
      const doc = scene.ownerDocument;
      const one = selector => scene.querySelector(selector);
      const setText = (element, text) => { if (element) element.textContent = text; };
      const eyebrow = () => { const label = one('.eyebrow'); if (label && slide.chapter) label.textContent = slide.chapter; else if (label) label.remove(); };
      // a list of copies of the first item (with the template's spacing between them)
      const refill = (container, model, items, fill) => {
        const space = model.previousSibling && model.previousSibling.nodeType === Node.TEXT_NODE ? model.previousSibling.nodeValue : '\n';
        const end = container.lastChild && container.lastChild.nodeType === Node.TEXT_NODE ? container.lastChild.nodeValue : '';
        const models = Array.from(container.children);
        container.replaceChildren();
        items.forEach((item, index) => {
          container.appendChild(doc.createTextNode(space));
          const copy = models[Math.min(index, models.length - 1)].cloneNode(true);
          fill(copy, item, index, models);
          container.appendChild(copy);
        });
        container.appendChild(doc.createTextNode(end));
      };
      const kind = template && template.getAttribute('data-name') === LAYOUT[slide.kind] ? slide.kind : 'points';
      const heading = one('h1, h2');
      if (kind === 'chapter') {
        setText(one('.section-number'), String(slide.number).padStart(2, '0'));
        setText(heading, slide.title);
      } else if (kind === 'quote' || kind === 'statement') {
        setText(one('blockquote'), kind === 'quote' ? slide.quote : slide.title);
        const source = one('.quote-source');
        if (source && kind === 'quote' && slide.source) source.textContent = slide.source; else if (source) source.remove();
      } else if (kind === 'numbers') {
        eyebrow();
        if (slide.title) setText(heading, slide.title); else if (heading) heading.remove();
        const stats = one('.stats'), model = stats && stats.querySelector('.stat');
        if (stats && model) {
          refill(stats, model, slide.numbers, (copy, number, index, models) => {
            copy.className = index ? 'stat reveal' : models[0].className;   // (the first one, amber, is the key figure)
            copy.setAttribute('style', '--order:' + (index + 2));
            copy.innerHTML = models[0].innerHTML;
            const value = copy.querySelector('.stat-value');
            value.replaceChildren();
            if (number.prefix) value.appendChild(doc.createTextNode(number.prefix));
            const counter = doc.createElement('span');
            counter.className = 'count-up';
            counter.setAttribute('data-to', number.to);
            if (number.decimals) counter.setAttribute('data-decimals', String(number.decimals));
            if (number.group) counter.setAttribute('data-separator', number.group === '\u202f' ? ' ' : number.group);
            if (number.decimals && number.mark === ',') counter.setAttribute('data-decimal', ',');   // (a decimal comma stays one)
            counter.textContent = number.value;
            value.appendChild(counter);
            if (number.suffix) value.appendChild(doc.createTextNode(number.suffix));
            setText(copy.querySelector('.stat-label'), number.label);
          });
          if (slide.numbers.length !== 3) stats.setAttribute('style', 'grid-template-columns: repeat(' + slide.numbers.length + ', minmax(0, 1fr))');
        }
      } else if (kind === 'cards') {
        eyebrow();
        setText(heading, slide.title);
        const cards = one('.cards'), model = cards && cards.querySelector('.card');
        if (cards && model) {
          refill(cards, model, slide.points, (copy, point, index, models) => {
            copy.innerHTML = models[index % models.length].innerHTML;   // (the icons take turns)
            copy.setAttribute('style', '--order:' + (index + 2));
            const split = /^(.{2,40}?)\s*(?::| — | – | - )\s*(.+)$/.exec(point);
            setText(copy.querySelector('b'), split ? split[1] : point);
            const line = copy.querySelector('span');
            if (split) setText(line, split[2]); else if (line) line.remove();
          });
          cards.classList.remove('cols-4', 'cols-5');
          if (slide.points.length > 3) cards.classList.add('cols-' + slide.points.length);
        }
      } else {
        const label = one('.eyebrow');
        if (label) label.remove();
        if (heading) heading.textContent = slide.title;
        let list = one('ul, ol');
        if (!list && slide.points.length) {   // (an empty slide as layout: a list of its own)
          list = doc.createElement('ul');
          list.className = 'big-list reveal';
          list.setAttribute('style', '--order:1');
          list.innerHTML = '<li><span></span></li>';
          (heading || scene).after(list);
        }
        if (list && list.querySelector('li')) {
          if (slide.points.length) refill(list, list.querySelector('li'), slide.points, (copy, point) => { copy.replaceChildren(); const words = doc.createElement('span'); words.textContent = point; copy.appendChild(words); });
          else list.remove();
        }
      }
      scene.querySelectorAll('[data-morph]').forEach(element => element.removeAttribute('data-morph'));   // (no glide between the new slides)
      scene.querySelectorAll(':scope > .speaker-notes').forEach(notes => { if (notes.previousSibling && notes.previousSibling.nodeType === Node.TEXT_NODE) notes.previousSibling.remove(); notes.remove(); });
      if (slide.notes.length) {
        const notes = doc.createElement('aside');
        notes.className = 'speaker-notes';
        slide.notes.forEach(note => { const paragraph = doc.createElement('p'); paragraph.textContent = note; notes.appendChild(paragraph); });
        scene.appendChild(doc.createTextNode('  '));
        scene.appendChild(notes);
        scene.appendChild(doc.createTextNode('\n    '));
      }
      const title = this.titleOf(slide);
      let name = slugOf(title);
      if (name.length > 32) { const cut = Array.from(name).slice(0, 32).join(''); name = cut.replace(/-[^-]*$/, '') || cut; }   // (a short name, cut at a word)
      scene.setAttribute('data-name', name || 'slide');
      scene.setAttribute('data-title', title);
      scene.setAttribute('data-estimate', String(this.SECONDS[slide.kind]));
      return scene;
    },
    /** Insert: the slides after the selected one, as one undo step; the first one is selected. */
    insert(slides) {
      let first = null;
      editor.closeDialog();
      editor.nextLabel = ui('editor.historyOutline');
      try {
        editor.edit(() => {
          let after = editor.selected;
          slides.forEach(slide => runSafely('outline slide', () => {
            const scene = editor.insertSlide(this.build(slide), after);
            after = scene;
            if (!first) first = scene;
          }));
        }, { render: false });
      } finally { editor.nextLabel = null; }
      this.text = '';
      if (first) editor.select(first); else editor.renderAll();
      showToast(ui('editor.outlineInserted', { count: slides.length }));
    },
  };
  /* ---- File › Save slides as pictures… (round 17B) ----
     The selected slide, the whole talk or one talk version as PNG pictures at 1920 x 1080 or 3840 x 2160, finished (after the
     last click) or at its start (before the first click), without the controls. Each slide is drawn offline: a still copy is
     put in a 1600 x 900 box of the page, its markup goes into an SVG image (a foreignObject) together with the page's own CSS
     (the selectors of html and body moved to two wrapper elements) and only the embedded fonts the slide uses, and the browser
     draws that image on a canvas. Pictures are already in the file as data, so nothing is fetched. The result is saved as
     separate files or as one zip (a store-only zip writer below: no library). */
  const slidePictures = {
    SIZES: [[1920, 1080], [3840, 2160]],
    cssCache: null,   // the page's CSS as the picture needs it, made once per run
    job: null,        // the run in progress ({ stopped }): each run has its own, so a window closed and opened again never resumes an old one

    /** The window: which slides, the size, finished or at the start, one zip or separate files. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('pictures.title'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html(true) +
        '<div class="picture-options">' +
        '<label class="editor-field"><span class="pic-size-label"></span><select class="pic-size"></select></label>' +
        '<label class="editor-field"><span class="pic-state-label"></span><select class="pic-state"></select></label>' +
        '<label class="editor-field"><span class="pic-pack-label"></span><select class="pic-pack"></select></label></div>' +
        '<p class="editor-note picture-progress" role="status" aria-live="polite" hidden></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary pic-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pic-go'), progress = box.querySelector('.picture-progress');
      const size = box.querySelector('.pic-size'), state = box.querySelector('.pic-state'), pack = box.querySelector('.pic-pack');
      box.querySelector('.editor-note').textContent = ui('pictures.intro');
      box.querySelector('.pic-size-label').textContent = ui('pictures.size');
      box.querySelector('.pic-state-label').textContent = ui('pictures.state');
      box.querySelector('.pic-pack-label').textContent = ui('pictures.pack');
      this.SIZES.forEach(([width, height]) => size.appendChild(new Option(width + ' × ' + height, width + 'x' + height)));
      state.replaceChildren(new Option(ui('pictures.stateEnd'), 'end'), new Option(ui('pictures.stateFirst'), 'first'));
      pack.replaceChildren(new Option(ui('pictures.packZip'), 'zip'), new Option(ui('pictures.packFiles'), 'files'));
      go.textContent = ui('pictures.save');
      const scope = exportScope.bind(box, { onChange: picked => { go.disabled = !picked.scenes.length; } });
      if (this.job) this.job.stopped = true;   // (an older window's run ends here, whatever it is doing)
      const jobs = [];   // the runs started from this window
      const dialogElement = dialog;
      new MutationObserver((records, observer) => { if (dialogElement.hidden) { jobs.forEach(job => { job.stopped = true; }); observer.disconnect(); } }).observe(dialogElement, { attributes: true, attributeFilter: ['hidden'] });   // (closed: stops)
      go.addEventListener('click', async () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        const [width, height] = size.value.split('x').map(Number);
        go.disabled = true;
        const job = this.job = { stopped: false };
        jobs.push(job);
        const options = { scenes: picked.scenes, route: picked.route, width, height, first: state.value === 'first', zip: pack.value === 'zip' && picked.scenes.length > 1, job };
        if (options.zip) {
          options.sink = await this.openZipFile(this.baseName(options));   // (a zip goes straight to its file when the browser lets it; else it is built in memory)
          if (options.sink === false) { go.disabled = false; return; }   // (the save window was cancelled)
        }
        if (job.stopped) { if (options.sink) options.sink.abort().catch(() => {}); return; }
        progress.hidden = false;
        this.save(options, (done, total) => { progress.textContent = ui('pictures.progress', { done, total }); }).then(count => {
          if (job.stopped && !job.finished) { showToast(ui(count === 0 ? 'pictures.stopped0' : count === 1 ? 'pictures.stopped1' : 'pictures.stopped', { count })); return; }   // (Stop: how many separate files were already saved)
          editor.closeDialog();
          showToast(ui(count === 1 ? 'pictures.saved1' : 'pictures.saved', { count }));
        }).catch(error => {
          go.disabled = false;
          progress.textContent = ui('pictures.failed', { error: error && error.message ? error.message : String(error) });
        });
      });
    },

    /** Draws the slides one after another and saves them as they finish (separate files: each is downloaded when drawn; a zip: built
        piece by piece, each picture kept only as a file blob, its checksum read in pieces); resolves with how many were saved.
        Closing the window stops it after the slide being drawn: nothing more is saved, and a half-made zip is dropped. */
    async save(options, onProgress) {
      this.cssCache = null;
      const job = options.job || { stopped: false };   // (this run's own cancellation: closing the window sets it, a later window never clears it)
      const base = this.baseName(options);
      const digits = String(options.scenes.length).length > 2 ? 3 : 2, single = options.scenes.length === 1;
      const zip = options.zip ? this.zipStart() : null;
      if (zip && options.sink) zip.sink = options.sink;
      let count = 0;
      try {
        for (let at = 0; at < options.scenes.length; at++) {
          if (job.stopped) return zip ? 0 : count;
          onProgress(at, options.scenes.length);
          await new Promise(done => setTimeout(done, 20));   // (the window shows the count; the page stays responsive between slides)
          const scene = options.scenes[at], slug = exportScope.slugOf(scene.getAttribute('data-name')) || 'slide';
          const blob = await this.draw(scene, options);
          if (job.stopped) return zip ? 0 : count;   // (closed while this slide was drawn: this one is not saved either)
          const numbered = String(at + 1).padStart(digits, '0') + '-' + slug + '.png';
          if (zip) { if (!(await this.zipAdd(zip, single ? base + '-' + slug + '.png' : numbered, blob, () => job.stopped))) return 0; }
          else downloadFile(single ? base + '-' + slug + '.png' : base + '-' + numbered, blob, 'image/png');   // (a picture leaves memory as soon as it is handed over)
          count++;
        }
        if (job.stopped) return zip ? 0 : count;
        onProgress(count, options.scenes.length);
        if (zip && zip.sink) { if (!(await this.zipFinishInto(zip, () => job.stopped))) return 0; job.finished = true; }   // (closed during the last writes: the file is dropped, not finished)
        else if (zip) downloadFile(base + '-slides.zip', this.zipFinish(zip), 'application/zip');
        return count;
      } finally {
        if (this.job === job || !this.job) this.cssCache = null;
        if (zip && zip.sink && !zip.closed) await zip.sink.abort().catch(() => {});   // (stopped or failed: the half-written file is dropped)
      }
    },
    /** The file name without its ending: the presentation's, with the talk version's name. */
    baseName(options) { return currentFileName().replace(/\.html?$/i, '') + (options.route ? '-' + exportScope.slugOf(options.route.name) : ''); },
    /** A zip goes straight to a file on disk (showSaveFilePicker, then a writable stream: no big blob in memory). Returns the stream,
        null when the browser has no such window (the zip is built in memory), false when the save window was cancelled. */
    async openZipFile(base) {
      if (window.top !== window || typeof window.showSaveFilePicker !== 'function') return null;
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: base + '-slides.zip', types: [{ description: ui('pictures.zipType'), accept: { 'application/zip': ['.zip'] } }] });
        return await handle.createWritable();
      } catch (error) { return error && error.name === 'AbortError' ? false : null; }
    },

    /** One slide as a PNG blob of options.width x options.height. */
    async draw(modelScene, options) {
      const host = offscreenBox();
      try {
        const { box } = this.pictureBox(modelScene, options, host);
        this.freezeMedia(box);
        const markup = new XMLSerializer().serializeToString(box).replace('<div ', '<div id="deck" ');
        const svg = this.svgOf(markup, this.fontsUsedBy(box), options.width, options.height);
        return await this.rasterize(svg, options.width, options.height);
      } finally { host.remove(); }
    },

    /** The deck box of one slide's picture, laid out in `host` (a box out of sight): the still copy, its footer and its own script's preview. */
    pictureBox(modelScene, options, host) {
      const assets = editor.modelAssets(), deckModel = editor.model.getElementById('deck');
      const name = modelScene.getAttribute('data-name');
      const step = options.first ? 0 : options.step, atEnd = step === undefined || (step >= stepsOf(modelScene) && step > 0);   // (the click the picture shows: none is the end)
      const box = document.createElement('div');   // the deck box (its id is added in the picture only: the page has its own #deck)
      box.className = 'deck';
      box.dataset.slide = name;
      ['data-font-headings', 'data-font-text', 'data-text-scale'].forEach(attribute => { if (deckModel.getAttribute(attribute)) box.setAttribute(attribute, deckModel.getAttribute(attribute)); });
      box.style.cssText = 'width:1600px;height:900px;';
      deck.querySelectorAll(':scope > .glow').forEach(glow => box.appendChild(glow.cloneNode(true)));
      const area = document.createElement('div');
      area.className = 'stage no-transitions still-slide';
      area.dataset.slide = name;
      area.style.cssText = 'left:0;top:0;transform:none;';
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (logo) { const logoCopy = document.importNode(logo, true); resolveAssets(logoCopy, assets); area.appendChild(logoCopy); }
      const copy = editorCanvas.stillCopyOf(modelScene, assets, step);   // (the cue state of that click: At the start, the effects in their first state, not their end state)
      const all = editor.modelScenes(), same = all.slice(0, all.indexOf(modelScene) + 1).filter(other => other.hasAttribute('data-backup') === modelScene.hasAttribute('data-backup')).length;
      // the number as the talk shows it: along the chosen version for its main slides (a version's own order), else the place in the file
      const along = options.route && !modelScene.hasAttribute('data-backup') ? editorRoutes.playedOf(options.route).indexOf(modelScene) : -2;
      slideFooter.apply(copy, modelScene.hasAttribute('data-backup') ? ui('slides.backupNumber', { number: same }) : along === -2 ? String(same) : along >= 0 ? String(along + 1) : ui('route.leftOutNumber'), deckModel);
      if (atEnd && modelScene.hasAttribute('data-end-state')) copy.classList.add('is-finished');   // (the end state of the slides that have one: as in print)
      area.appendChild(copy);
      box.appendChild(area);
      host.appendChild(box);
      const behaviour = slideBehaviours[name];   // (a slide with its own script draws what it needs, as in print and on the canvas)
      if (behaviour && behaviour.preparePreview) runSafely('picture preview', () => behaviour.preparePreview(copy, atEnd));
      fitHeroTitles(copy);
      return { box, copy };
    },

    /** Checking tool (cue_parity.mjs): the cue state of the picture of slide `name` at click `step`, described. */
    cueState(name, step) {
      const scene = editor.modelScenes().concat(editor.templateScenes()).find(item => item.getAttribute('data-name') === name), host = offscreenBox();
      try { return cueParity.snapshot(this.pictureBox(scene, { step }, host).copy); } finally { host.remove(); }
    },

    /** Videos cannot play in a picture: each becomes its poster picture, or a black box of the same size and classes. */
    freezeMedia(container) {
      container.querySelectorAll('video').forEach(video => {
        if (!video.getAttribute('src') && !video.querySelector('source')) return;   // (a video not chosen yet: the empty frame with its play sign, as on the slide)
        const poster = video.getAttribute('poster');
        const still = document.createElement(poster ? 'img' : 'div');
        still.className = video.className;
        if (video.getAttribute('style')) still.setAttribute('style', video.getAttribute('style'));
        if (poster) still.setAttribute('src', poster); else still.style.background = '#000';
        video.replaceWith(still);
      });
      container.querySelectorAll('audio, canvas, script').forEach(item => item.remove());
    },

    /** The font families a slide uses (all its elements, and the theme's three), lower case. */
    fontsUsedBy(container) {
      const families = new Set();
      const add = value => String(value || '').split(',').forEach(part => { const name = part.trim().replace(/^["']|["']$/g, '').toLowerCase(); if (name) families.add(name); });
      [container].concat(Array.from(container.querySelectorAll('*'))).forEach(element => add(getComputedStyle(element).fontFamily));
      const rootStyle = getComputedStyle(root);
      ['--font-display', '--font-body', '--font-mono', '--font-theme-display', '--font-theme-body', '--font-theme-mono'].forEach(token => add(rootStyle.getPropertyValue(token)));
      return families;
    },

    /** The page's CSS for the picture: every rule of the page's style sheets, html and :root moved to .picture-root and body to
        .picture-body (the two wrapper elements), without the embedded fonts (added by fontFacesFor) and the animations. */
    pageCss() {
      if (this.cssCache !== null) return this.cssCache;
      const moved = selector => selector.replace(/:root\b/g, '.picture-root').replace(/(^|[\s,>+~(])html(?![\w-])/g, '$1.picture-root').replace(/(^|[\s,>+~(])body(?![\w-])/g, '$1.picture-body');
      const text = rule => {
        if (rule.type === CSSRule.STYLE_RULE) {
          const selector = moved(rule.selectorText);
          return selector === rule.selectorText ? rule.cssText : selector + rule.cssText.slice(rule.selectorText.length);
        }
        if (rule.type === CSSRule.FONT_FACE_RULE || rule.type === CSSRule.KEYFRAMES_RULE || rule.type === CSSRule.PAGE_RULE || rule.type === CSSRule.IMPORT_RULE) return '';
        if (rule.cssRules && rule.cssText.indexOf('{') > 0) return rule.cssText.slice(0, rule.cssText.indexOf('{')) + '{' + Array.from(rule.cssRules).map(text).join('\n') + '}';   // (@media, @supports, @layer, @container)
        return rule.cssText;
      };
      const parts = [];
      Array.from(document.styleSheets).forEach(sheet => {
        if (sheet.ownerNode && (sheet.ownerNode.id === 'deckFonts' || sheet.ownerNode.classList.contains('print-page-size'))) return;
        try { Array.from(sheet.cssRules).forEach(rule => parts.push(text(rule))); } catch (e) { /* a sheet the page cannot read */ }
      });
      this.cssCache = parts.join('\n');
      return this.cssCache;
    },

    /** The @font-face rules (with their data) of the families `used`. */
    fontFacesFor(used) {
      const sheet = Array.from(document.styleSheets).find(item => item.ownerNode && item.ownerNode.id === 'deckFonts');
      if (!sheet) return '';
      return Array.from(sheet.cssRules).filter(rule => rule.type === CSSRule.FONT_FACE_RULE && used.has(rule.style.getPropertyValue('font-family').trim().replace(/^["']|["']$/g, '').toLowerCase())).map(rule => rule.cssText).join('\n');
    },

    /** The SVG image text: the slide's markup and CSS inside a foreignObject, scaled to width x height. */
    svgOf(markup, used, width, height) {
      const rootStyle = root.getAttribute('style') || '';
      const css = (this.pageCss() + '\n' + this.fontFacesFor(used) + '\n.picture-root, .picture-body { margin: 0; width: 1600px; height: 900px; overflow: hidden; }').split(']]>').join(']]]]><![CDATA[>');
      const rootAttributes = Array.from(root.attributes).filter(attribute => /^data-/.test(attribute.name)).map(attribute => ' ' + attribute.name + '="' + escapeHtml(attribute.value) + '"').join('');
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 1600 900"><foreignObject x="0" y="0" width="1600" height="900">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" class="picture-root"' + rootAttributes + ' style="' + escapeHtml(rootStyle) + '"><style><![CDATA[' + css + ']]></style>' +
        '<div class="picture-body">' + markup + '</div></div></foreignObject></svg>';
    },

    /** The SVG image drawn on a canvas as a PNG blob. */
    async rasterize(svg, width, height) {
      // (a data address, not a blob one: a canvas that drew a blob address with a foreignObject cannot be saved)
      const url = await new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.onerror = () => fail(new Error(ui('pictures.notDrawn'))); reader.readAsDataURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })); });
      {
        const image = new Image();
        image.src = url;
        await image.decode().catch(() => { throw new Error(ui('pictures.notDrawn')); });
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(image, 0, 0, width, height);
        const blob = await new Promise((done, fail) => canvas.toBlob(result => (result ? done(result) : fail(new Error(ui('pictures.notDrawn')))), 'image/png'));
        canvas.width = canvas.height = 0;   // (the 4K canvas memory goes back at once)
        return blob;
      }
    },

    /** A zip file without compression (store), made piece by piece: zipStart(), zipAdd() for each picture, zipFinish(). The pictures stay blobs. */
    zipStart() {
      const now = new Date();
      return { pieces: [], directory: [], offset: 0, count: 0, encoder: new TextEncoder(), time: (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), date: ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate() };
    },
    /** The CRC-32 of a blob, read in pieces (the page stays responsive and nothing big is held); null when `cancelled()` says stop. */
    async crcOfBlob(blob, cancelled) {
      const table = this.crcTable || (this.crcTable = Array.from({ length: 256 }, (unused, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
      const reader = (typeof blob.stream === 'function' ? blob.stream() : new Response(blob).body).getReader();
      let c = 0xFFFFFFFF, sinceYield = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        for (let i = 0; i < value.length; i++) c = table[(c ^ value[i]) & 0xFF] ^ (c >>> 8);
        sinceYield += value.length;
        if (sinceYield >= 4194304) {   // (every 4 MB: let the page breathe, and look whether the window was closed)
          sinceYield = 0;
          await new Promise(resume => setTimeout(resume, 0));
          if (cancelled && cancelled()) { reader.cancel().catch(() => {}); return null; }
        }
      }
      return (c ^ 0xFFFFFFFF) >>> 0;
    },
    /** Adds one picture (a blob) to the zip being made: its headers now, its data as the blob itself. False when stopped. */
    async zipAdd(zip, fileName, blob, cancelled) {
      const crc = await this.crcOfBlob(blob, cancelled);
      if (crc === null || (cancelled && cancelled())) return false;
      const name = zip.encoder.encode(fileName), size = blob.size;
      const head = new DataView(new ArrayBuffer(30));
      [[0, 4, 0x04034B50], [4, 2, 20], [6, 2, 0x0800], [8, 2, 0], [10, 2, zip.time], [12, 2, zip.date], [14, 4, crc], [18, 4, size], [22, 4, size], [26, 2, name.length], [28, 2, 0]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? head.setUint32(at, value, true) : head.setUint16(at, value, true)));
      const entry = new DataView(new ArrayBuffer(46));
      [[0, 4, 0x02014B50], [4, 2, 20], [6, 2, 20], [8, 2, 0x0800], [10, 2, 0], [12, 2, zip.time], [14, 2, zip.date], [16, 4, crc], [20, 4, size], [24, 4, size], [28, 2, name.length], [30, 2, 0], [32, 2, 0], [34, 2, 0], [36, 2, 0], [38, 4, 0], [42, 4, zip.offset]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? entry.setUint32(at, value, true) : entry.setUint16(at, value, true)));
      await this.zipWrite(zip, [new Uint8Array(head.buffer), name, blob]);
      zip.directory.push(new Uint8Array(entry.buffer), name);
      zip.offset += 30 + name.length + size;
      zip.count++;
      if (zip.offset > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));   // (stops at once, not after every slide is drawn)
      return true;
    },
    /** The pieces of a picture's entry go to the file stream when there is one (nothing stays in memory), else they are kept. */
    async zipWrite(zip, pieces) {
      if (!zip.sink) { zip.pieces.push(...pieces); return; }
      for (const piece of pieces) await zip.sink.write(piece);
    },
    /** The end of the zip: the directory of the entries and the closing record. */
    zipTail(zip) {
      const directorySize = zip.directory.reduce((sum, piece) => sum + piece.length, 0);
      const end = new DataView(new ArrayBuffer(22));
      [[0, 4, 0x06054B50], [4, 2, 0], [6, 2, 0], [8, 2, zip.count], [10, 2, zip.count], [12, 4, directorySize], [16, 4, zip.offset], [20, 2, 0]]
        .forEach(([at, bytes, value]) => (bytes === 4 ? end.setUint32(at, value, true) : end.setUint16(at, value, true)));
      if (zip.offset + directorySize > 0xFFFFFFFE) throw new Error(ui('pictures.tooBig'));
      return zip.directory.concat([new Uint8Array(end.buffer)]);
    },
    /** The zip file (a blob of the pieces: nothing is copied) from the pictures added. */
    zipFinish(zip) { return new Blob(zip.pieces.concat(this.zipTail(zip)), { type: 'application/zip' }); },
    /** The zip written to its file stream is finished and closed; false (and nothing committed) when `cancelled()` says stop before the last write or the close. */
    async zipFinishInto(zip, cancelled) {
      for (const piece of this.zipTail(zip)) {
        if (cancelled && cancelled()) return false;
        await zip.sink.write(piece);
      }
      if (cancelled && cancelled()) return false;
      await zip.sink.close();
      zip.closed = true;
      return true;
    },
  };
  window.__deckCuePicture = (name, step) => slidePictures.cueState(name, step);   // (checking tool cue_parity.mjs, editor open)

  /* ---- File › Save a reading version… (round 12A) ----
     A separate, linear HTML file made from the work as it is now: the title, a table of contents of the chapters (slides
     in a row with the same data-title), then every slide as a section (h1 the presentation, h2 a chapter, h3 a slide, h4
     the headings on it), its texts in reading order, lists as lists, tables with headers, pictures scaled down with their
     description ("No description" where there is none), charts and data effects as tables made from their own numbers,
     other effects named in words ("Wheel with: …"), the speaker notes when asked. No scripts; light and dark follow the
     reader's system; a print style. Skipped slides are left out; backup slides come last. */
  /* ---- Which slides go in a shared copy (Save a copy with the slides only…, Save a reading version…; round 16B) ----
     The whole talk or one talk version, with or without the backup slides, and the list of slides that will be in the
     file, shown before anything is written. A slide that is left out takes its notes, its links and the pictures only it
     uses with it (narrowToSlides, pruneAssetsOf). */
  const exportScope = {
    /** The slides (model scenes) in presentation order: choice '' = the whole talk in the file's order, else the number of a talk version. */
    scenesFor(choice, backups) {
      if (choice === 'current') return editor.selected ? [editor.selected] : [];   // (Save slides as pictures: only the selected slide)
      const all = editor.modelScenes();
      const route = choice === '' ? null : editorRoutes.routes()[Number(choice)];
      if (!route) return all.filter(scene => backups || !scene.hasAttribute('data-backup'));
      return editorRoutes.scenesOf(route).concat(backups ? all.filter(scene => scene.hasAttribute('data-backup')) : []);
    },
    /** "10-minute-version": a file name part from a version's name. */
    slugOf(text) { return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); },
    /** The choice's markup: whole talk / each version, the backup tick, the count and the list. */
    html(withCurrent) {   // withCurrent: a first choice, the selected slide only (round 17B)
      const talk = editorRoutes.talkScenes(), backups = editor.modelScenes().length - talk.length;
      const versions = editorRoutes.routes().map((route, number) => {
        const scenes = editorRoutes.playedOf(route), seconds = scenes.reduce((sum, scene) => sum + editorRoutes.secondsOf(scene), 0);
        return '<label class="editor-check"><input type="radio" name="scope" value="' + number + '"><span>' + escapeHtml(ui('scope.version', { name: route.name || ui('route.newName', { number: number + 1 }), count: scenes.length, time: formatMinutesSeconds(seconds) })) + '</span></label>';
      }).join('');
      return '<fieldset class="scope-box"><legend>' + escapeHtml(ui('scope.legend')) + '</legend>' +
        (withCurrent ? '<label class="editor-check"><input type="radio" name="scope" value="current" checked><span>' + escapeHtml(ui('scope.current')) + '</span></label>' : '') +
        '<label class="editor-check"><input type="radio" name="scope" value=""' + (withCurrent ? '' : ' checked') + '><span>' + escapeHtml(ui('scope.whole', { count: talk.length })) + '</span></label>' + versions +
        (backups ? '<label class="editor-check scope-backups-row"><input type="checkbox" class="scope-backups" checked><span>' + escapeHtml(ui('scope.backups', { count: backups })) + '</span></label>' : '') +
        '<p class="scope-count" aria-live="polite"></p><ol class="scope-list"></ol><p class="editor-note scope-extra"></p></fieldset>';
    },
    /** Wires the choice inside `box` (markup from html()); options.left: the slides marked Skip are left out of the file;
        options.extra(scenes): one more line under the list; options.onChange(picked). Returns { picked() }. */
    bind(box, options) {
      const opts = options || {};
      const picked = () => {
        const choice = (box.querySelector('input[name="scope"]:checked') || { value: '' }).value;
        const backupBox = box.querySelector('.scope-backups');
        const backups = backupBox ? backupBox.checked : false;
        const all = this.scenesFor(choice, backups);
        const scenes = opts.left ? all.filter(scene => !scene.hasAttribute('data-skip')) : all;
        const route = choice === '' || choice === 'current' ? null : editorRoutes.routes()[Number(choice)];
        return { choice, backups, scenes, route, skipped: all.length - scenes.length };
      };
      const draw = () => {
        const now = picked();
        box.querySelector('.scope-count').textContent = now.scenes.length ? ui('scope.count', { count: now.scenes.length }) : ui('scope.empty');
        box.querySelector('.scope-list').innerHTML = now.scenes.map((scene, index) => '<li>' + escapeHtml(scene.getAttribute('data-title') || scene.getAttribute('data-name')) +
          (scene.hasAttribute('data-backup') ? ' <span class="scope-tag">' + escapeHtml(ui('scope.backupTag')) + '</span>' : '') +
          (scene.hasAttribute('data-skip') ? ' <span class="scope-tag">' + escapeHtml(ui('scope.skipTag')) + '</span>' : '') + '</li>').join('');
        const extra = [now.skipped ? ui('scope.skippedLeft', { count: now.skipped }) : '', opts.extra ? opts.extra(now) : ''].filter(Boolean).join(' ');
        box.querySelector('.scope-extra').textContent = extra;
        box.querySelector('.scope-extra').hidden = !extra;
        if (opts.onChange) opts.onChange(now);
      };
      box.querySelectorAll('input[name="scope"]').forEach(input => input.addEventListener('change', () => {
        const backupBox = box.querySelector('.scope-backups');
        if (backupBox) backupBox.checked = input.value === '';   // (a version: its own slides; the backups are one tick away)
        draw();
      }));
      const backupBox = box.querySelector('.scope-backups');
      if (backupBox) backupBox.addEventListener('change', draw);
      draw();
      return { picked, draw };
    },
    /** The pictures, videos and sounds these slides (and the logo) use, of all the files: how many are kept. */
    mediaKept(scenes) {
      const assets = editor.modelAssets(), total = Object.keys(assets).length;
      const used = new Set();
      const collect = container => container.querySelectorAll('[data-asset], [data-asset-poster], [data-asset-background]').forEach(element => ['data-asset', 'data-asset-poster', 'data-asset-background'].forEach(attribute => { if (element.getAttribute(attribute)) used.add(element.getAttribute(attribute)); }));
      blockAssetNamesOf(editor.model).forEach(name => used.add(name));   // (the masters of reusable blocks stay in every copy)
      const kept = new Set(scenes);
      scenes.forEach(scene => { collect(scene); if (scene.getAttribute('data-asset-background')) used.add(scene.getAttribute('data-asset-background')); ['data-narration', 'data-narration-captions'].forEach(attribute => { if (scene.getAttribute(attribute)) used.add(scene.getAttribute(attribute)); }); });
      Array.from(editor.modelStage().children).forEach(child => { if (!(child.matches && child.matches('section.scene')) && child.querySelectorAll) collect(child); });   // (the logo and other parts of the stage)
      const kept2 = Object.keys(assets).filter(name => used.has(name));
      return { kept: kept2.length, total, size: kept2.reduce((sum, name) => sum + String(assets[name]).length, 0), all: Object.keys(assets).reduce((sum, name) => sum + String(assets[name]).length, 0), scenes: kept.size };
    },
    /** Save a copy with the slides only…: the window, then the copy (no editor, no presenter view, no speaker notes). */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('scope.titleSlides'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + this.html() + '<div class="editor-buttons"><button type="button" class="is-primary scope-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.scope-save');
      box.querySelector('.editor-note').textContent = ui('scope.introSlides');
      go.textContent = ui('scope.saveSlides');
      const scope = this.bind(box, { extra: picked => {
        const media = this.mediaKept(picked.scenes);
        const cut = this.linksCut(picked.scenes);
        return (media.total ? ui('scope.media', { kept: media.kept, total: media.total, size: mediaInventory.megabytes(media.size) }) : '') + (cut ? ' ' + ui('scope.linksCut', { count: cut }) : '');
      }, onChange: picked => { go.disabled = !picked.scenes.length; } });
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        editor.closeDialog();
        const names = picked.scenes.map(scene => scene.getAttribute('data-name'));
        const whole = !picked.route && picked.backups;   // (everything: the file as it is)
        editor.exportWithout({ editor: true, presenter: true, scope: whole ? null : { names, version: !!picked.route, label: picked.route ? this.slugOf(picked.route.name) : '' } });
      });
    },
    /** How many links (agenda buttons, links to a slide) in these slides point to a slide that is left out. */
    linksCut(scenes) {
      const keep = new Set(scenes.map(scene => scene.getAttribute('data-name')));
      let count = 0;
      scenes.forEach(scene => [scene].concat(Array.from(scene.querySelectorAll('[data-goto], [data-until]'))).forEach(node => ['data-goto', 'data-until'].forEach(attribute => {
        const target = node.getAttribute(attribute);
        if (target !== null && !keep.has(target)) count++;
      })));
      return count;
    },
  };

  /* ---- File › Save a show pack… (round 32B) ----
     One operation for a backup operator: a matched set of files for the chosen talk version, named alike (deck name, version,
     date) and saved as one zip (the store-only writer of slidePictures) or as separate downloads:
       -audience.html        the talk without the editor (view-only; the presenter view stays)
       -print.html           opens the audience copy at #print-pdf (the page prints one slide a page: choose Save as PDF);
                             a PDF cannot be made offline without a library, so the print window does it
       -cue-sheet.html       a page of its own: per slide the clicks, the notes and the time (no scripts; prints on A4)
       -media-checklist.txt  every picture, video and sound of the version with its size and slides
       README.txt            the files, the deck's save time, how to run it
     Nothing here changes the deck. */
  const editorShowPack = {
    /** The window: the talk version and how to save it. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.pack.title'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html() +
        '<label class="editor-field"><span class="pack-how-label"></span><select class="pack-how"></select></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary pack-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), go = box.querySelector('.pack-save'), how = box.querySelector('.pack-how');
      box.querySelector('.editor-note').textContent = ui('editor.pack.intro');
      box.querySelector('.pack-how-label').textContent = ui('editor.pack.how');
      how.replaceChildren(new Option(ui('editor.pack.zip'), 'zip'), new Option(ui('editor.pack.files'), 'files'));
      go.textContent = ui('editor.pack.save');
      const scope = exportScope.bind(box, { extra: picked => {
        const media = exportScope.mediaKept(picked.scenes);
        return media.total ? ui('scope.media', { kept: media.kept, total: media.total, size: mediaInventory.megabytes(media.size) }) : '';
      }, onChange: picked => { go.disabled = !picked.scenes.length; } });
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        editor.closeDialog();
        this.save(picked, how.value);
      });
    },
    /** "2026-12-01" and "14:05" of now. */
    dateText(now) { const pad = number => String(number).padStart(2, '0'); return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()); },
    timeText(now) { const pad = number => String(number).padStart(2, '0'); return pad(now.getHours()) + ':' + pad(now.getMinutes()); },
    /** The part every file name starts with: deck name, the version's name when there is one, and the date. */
    baseName(picked, now) {
      const deckName = currentFileName().replace(/\.html?$/i, '').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '') || 'presentation';
      const version = picked.route ? exportScope.slugOf(picked.route.name) : '';
      return deckName + (version ? '-' + version : '') + '-' + this.dateText(now);
    },

    /** Makes the files and saves them. */
    async save(picked, how) {
      const now = new Date(), base = this.baseName(picked, now);
      const names = picked.scenes.map(scene => scene.getAttribute('data-name'));
      const whole = !picked.route && picked.backups;   // (everything: the file as it is)
      const scope = whole ? null : { names, version: !!picked.route, label: '' };
      showToast(ui('editor.pack.working'));
      await new Promise(resume => setTimeout(resume, 30));   // (the message shows before the heavy work)
      try {
        const audience = base + '-audience.html';
        const files = [
          { name: audience, text: editor.serialize({ withoutEditor: true, scope, showPack: true }), type: 'text/html;charset=utf-8' },
          { name: base + '-print.html', text: this.printLauncher(audience), type: 'text/html;charset=utf-8' },
          { name: base + '-cue-sheet.html', text: this.cueSheet(picked, now), type: 'text/html;charset=utf-8' },
          { name: base + '-media-checklist.txt', text: this.mediaChecklist(picked, now), type: 'text/plain;charset=utf-8' },
        ];
        files.push({ name: how === 'zip' ? 'README.txt' : base + '-README.txt', text: this.readme(picked, now, files), type: 'text/plain;charset=utf-8' });
        if (how === 'zip') {
          const zip = slidePictures.zipStart();
          for (const file of files) await slidePictures.zipAdd(zip, base + '/' + file.name, new Blob([file.text], { type: file.type }), null);
          downloadFile(base + '.zip', slidePictures.zipFinish(zip), 'application/zip');
          showToast(ui('editor.pack.done', { count: files.length, name: base + '.zip' }));
        } else {
          for (const file of files) { downloadFile(file.name, file.text, file.type); await new Promise(resume => setTimeout(resume, 350)); }   // (a pause between downloads: browsers ask about many at once)
          showToast(ui('editor.pack.done', { count: files.length, name: base }));
        }
      } catch (error) {
        showToast(ui('editor.saveFailed', { error: error && error.message ? error.message : String(error) }));
      }
    },

    /** The print copy: a small page that opens the audience copy at its print address (the audience copy prints itself there). */
    printLauncher(audience) {
      const link = encodeURI(audience) + '#print-pdf';
      return '<!doctype html>\n<html lang="' + escapeHtml(document.documentElement.lang || 'en') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<title>' + escapeHtml(DEFAULT_TITLE) + ' · ' + escapeHtml(ui('editor.pack.printTitle')) + '</title>\n<meta http-equiv="refresh" content="0; url=' + escapeHtml(link) + '">\n' +
        '<style>body { font: 18px/1.5 system-ui, sans-serif; max-width: 36em; margin: 12vh auto; padding: 0 1em; } a { color: #0b57d0; }</style>\n</head>\n<body>\n' +
        '<h1>' + escapeHtml(DEFAULT_TITLE) + '</h1>\n<p>' + escapeHtml(ui('editor.pack.printNote')) + '</p>\n<p><a href="' + escapeHtml(link) + '">' + escapeHtml(ui('editor.pack.printLink')) + '</a></p>\n</body>\n</html>\n';
    },

    /** The version's name for the files' words. */
    versionName(picked) { return picked.route ? picked.route.name : ui('route.fullTalk'); },
    /** The cue of click `step` of a model slide: the presenter's own words when this file has the presenter view, else "Click 2". */
    clickCue(scene, step) {
      const plain = ui('editor.pack.clickN', { step });
      if (!hasPresenterView()) return plain;
      return runSafely('show pack cue', () => stepClickCue(scene, step), plain) || plain;
    },
    /** The slides of a version in three lists: the talk (no backup, none marked Skip; numbered 1, 2, …), the backup slides (B1, B2, …) and the skipped ones. The cue sheet, the media checklist and the README all count from these. */
    slideLists(picked) {
      const backups = picked.scenes.filter(scene => scene.hasAttribute('data-backup'));
      const talk = picked.scenes.filter(scene => !scene.hasAttribute('data-backup') && !scene.hasAttribute('data-skip'));
      const skipped = picked.scenes.filter(scene => !scene.hasAttribute('data-backup') && scene.hasAttribute('data-skip'));
      return { talk, backups, skipped };
    },
    /** The cue sheet as a page of its own: one row per slide of the version (no backup slides, none marked Skip), then the backup slides. */
    cueSheet(picked, now) {
      const { talk, backups } = this.slideLists(picked);
      const slideTitle = scene => scene.getAttribute('data-title') || scene.getAttribute('data-name') || '';
      let done = 0, speaker = '';
      const rows = talk.map((scene, at) => {
        if (scene.hasAttribute('data-speaker')) speaker = scene.getAttribute('data-speaker');
        const seconds = parseInt(scene.getAttribute('data-estimate'), 10) || 0;
        done += seconds;
        const clicks = [];
        for (let step = 1; step <= stepsOf(scene); step++) clicks.push(this.clickCue(scene, step));
        const notes = Array.from((scene.querySelector('.speaker-notes') || { children: [] }).children).map(part => {
          const text = part.textContent.replace(/\s+/g, ' ').trim();
          const click = part.hasAttribute('data-note-step') ? parseInt(part.getAttribute('data-note-step'), 10) : 0;
          return text ? (click ? '<b class="at">' + escapeHtml(ui('editor.pack.clickN', { step: click })) + '</b> ' : '') + escapeHtml(text) : '';
        }).filter(Boolean);
        return { number: at + 1, title: slideTitle(scene), speaker, clicks, cues: productionCues.of(scene), notes, seconds, done };
      });
      const withSpeakers = rows.some(row => row.speaker);
      const total = rows.reduce((sum, row) => sum + row.seconds, 0);
      const summary = [this.versionName(picked), ui(rows.length === 1 ? 'route.oneSlide' : 'route.slides', { count: rows.length }), ui('cuesheet.planned', { time: formatMinutesSeconds(total) }), this.dateText(now) + ' ' + this.timeText(now)];
      const body = rows.map(row => '<tr><td class="n">' + row.number + '</td><td class="t">' + escapeHtml(row.title) + '</td>' + (withSpeakers ? '<td>' + escapeHtml(row.speaker) + '</td>' : '') +
        '<td>' + (row.clicks.length ? '<ol>' + row.clicks.map(cue => '<li>' + escapeHtml(cue) + '</li>').join('') + '</ol>' : '<span class="none">' + escapeHtml(ui('cuesheet.noClicks')) + '</span>') + productionCues.sheetHtml(row.cues) + '</td>' +
        '<td>' + (row.notes.length ? row.notes.map(text => '<p>' + text + '</p>').join('') : '<span class="none">' + escapeHtml(ui('print.noNotes')) + '</span>') + '</td>' +
        '<td class="time"><b>' + formatMinutesSeconds(row.seconds) + '</b><br>' + escapeHtml(ui('cuesheet.by', { time: formatMinutesSeconds(row.done) })) + '</td></tr>').join('\n');
      return '<!doctype html>\n<html lang="' + escapeHtml(document.documentElement.lang || 'en') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + escapeHtml(DEFAULT_TITLE) + ' · ' + escapeHtml(ui('editor.pack.cueTitle')) + '</title>\n' +
        '<style>\n@page { size: A4 portrait; margin: 10mm; }\nbody { font: 13px/1.4 system-ui, sans-serif; color: #111; margin: 12px; }\nh1 { font-size: 20px; margin: 0 0 2px; }\nh2 { font-size: 15px; margin: 18px 0 4px; }\nheader p { margin: 0 0 10px; color: #444; }\n' +
        'table { border-collapse: collapse; width: 100%; }\nth, td { border: 1px solid #999; padding: 4px 6px; vertical-align: top; text-align: left; }\nth { background: #eee; }\ntr { break-inside: avoid; }\n' +
        'td.n { width: 2.2em; text-align: right; font-weight: 700; }\ntd.t { font-weight: 700; width: 11em; }\ntd.time { white-space: nowrap; width: 5.5em; }\nol { margin: 0; padding-left: 1.4em; }\n.cue-cues { margin: 4px 0 0; padding: 0; list-style: none; font-size: .92em; }\n.cue-cues span { color: #555; }\np { margin: 0 0 4px; }\n.at { color: #7a3d00; }\n.none { color: #777; }\n</style>\n</head>\n<body>\n' +
        '<header><h1>' + escapeHtml(DEFAULT_TITLE) + '</h1><p>' + escapeHtml(summary.join(' · ')) + '</p></header>\n<table>\n<thead><tr><th>#</th><th>' + escapeHtml(ui('cuesheet.slide')) + '</th>' + (withSpeakers ? '<th>' + escapeHtml(ui('cuesheet.speaker')) + '</th>' : '') +
        '<th>' + escapeHtml(ui('cuesheet.clicks')) + '</th><th>' + escapeHtml(ui('cuesheet.notes')) + '</th><th>' + escapeHtml(ui('cuesheet.time')) + '</th></tr></thead>\n<tbody>\n' + body + '\n</tbody>\n</table>\n' +
        (backups.length ? '<h2>' + escapeHtml(ui('editor.pack.backupSlides')) + '</h2>\n<ul>' + backups.map(scene => '<li>' + escapeHtml(slideTitle(scene)) + '</li>').join('') + '</ul>\n' : '') + '</body>\n</html>\n';
    },

    /** Every picture, video and sound the version uses: [{ name, kind, format, bytes, places: ['slide 3 "Title"'], missing }] in the order of first use. */
    mediaOf(picked) {
      const assets = editor.modelAssets(), found = new Map();
      const attributes = mediaInventory.ATTRIBUTES, selector = attributes.map(name => '[' + name + ']').join(', ');
      const add = (element, place) => attributes.forEach(attribute => {
        const name = element.getAttribute && element.getAttribute(attribute);
        if (!name) return;
        if (!found.has(name)) {
          const data = assets[name];
          const info = data ? mediaInventory.kindOf(data) : { kind: 'other', format: '' };
          const vtt = data && /^data:text\/vtt/i.test(String(data));
          const base64 = data ? String(data).replace(/^data:[^,]*,/, '') : '';
          found.set(name, { name, kind: vtt ? 'captions' : info.kind, format: vtt ? 'VTT' : info.format, bytes: Math.floor(base64.length * 3 / 4), places: [], missing: !data });
        }
        const places = found.get(name).places;
        if (!places.includes(place)) places.push(place);
      });
      const lists = this.slideLists(picked);
      picked.scenes.forEach(scene => {   // (numbered as the cue sheet does: the talk 1, 2, …, the backup slides B1, B2, …)
        const title = scene.getAttribute('data-title') || scene.getAttribute('data-name') || '';
        const talkAt = lists.talk.indexOf(scene), backupAt = lists.backups.indexOf(scene);
        const place = talkAt >= 0 ? ui('editor.pack.mediaSlide', { number: talkAt + 1, title }) : backupAt >= 0 ? ui('editor.pack.mediaSlide', { number: 'B' + (backupAt + 1), title }) : ui('editor.pack.mediaSlideSkipped', { title });
        add(scene, place);
        scene.querySelectorAll(selector).forEach(element => add(element, place));
      });
      Array.from(editor.modelStage().children).forEach(child => {
        if (child.matches && child.matches('section.scene') || !child.querySelectorAll) return;
        const place = ui('editor.pack.mediaLogo');
        add(child, place);
        child.querySelectorAll(selector).forEach(element => add(element, place));
      });
      return Array.from(found.values());
    },
    /** The checklist as a text file (Windows line ends), grouped: videos, sounds, pictures, captions and others. */
    mediaChecklist(picked, now) {
      const list = this.mediaOf(picked);
      const groups = [['video', 'editor.pack.mediaVideos'], ['audio', 'editor.pack.mediaSounds'], ['image', 'editor.pack.mediaPictures'], ['captions', 'editor.pack.mediaCaptions'], ['other', 'editor.pack.mediaOthers']];
      const lines = [ui('editor.pack.mediaTitle', { title: DEFAULT_TITLE, version: this.versionName(picked) }), ui('editor.pack.readmeMade', { date: this.dateText(now), time: this.timeText(now), file: currentFileName() }), '', ui('editor.pack.mediaIntro'), ''];
      if (!list.length) lines.push(ui('editor.pack.mediaNone'));
      groups.forEach(([kind, key]) => {
        const some = list.filter(item => item.kind === kind);
        if (!some.length) return;
        lines.push(ui(key, { count: some.length }));
        some.forEach(item => lines.push('[ ] ' + item.name + (item.format ? '  ' + item.format : '') + '  ' + (item.missing ? ui('editor.pack.mediaMissing') : mediaInventory.megabytes(item.bytes)) + '  -  ' + item.places.join('; ')));
        lines.push('');
      });
      if (list.length) lines.push(ui('editor.pack.mediaTotal', { count: list.length, size: mediaInventory.megabytes(list.reduce((sum, item) => sum + item.bytes, 0)) }));
      return lines.join('\r\n') + '\r\n';
    },

    /** README.txt: the files, the deck's version (its save time) and how to run it. */
    readme(picked, now, files) {
      const stamp = deck.getAttribute('data-saved-at');
      const saved = stamp && !Number.isNaN(Date.parse(stamp)) ? new Date(stamp) : null;
      const lists = this.slideLists(picked), talk = lists.talk.length, backups = lists.backups.length;
      const words = ['editor.pack.fileAudience', 'editor.pack.filePrint', 'editor.pack.fileCue', 'editor.pack.fileMedia'];
      const lines = [
        ui('editor.pack.readmeTitle', { title: DEFAULT_TITLE }), '',
        ui('editor.pack.readmeMade', { date: this.dateText(now), time: this.timeText(now), file: currentFileName() }),
        saved ? ui('editor.pack.readmeSaved', { stamp: this.dateText(saved) + ' ' + this.timeText(saved) }) : ui('editor.pack.readmeNotSaved'),
        ...(editor.dirty ? [ui('editor.pack.readmeUnsaved')] : []),
        ui('editor.pack.readmeTalk', { version: this.versionName(picked), count: talk, backups: backups ? ui('editor.pack.readmeBackups', { count: backups }) : '' }), '',
        ui('editor.pack.readmeFiles'), ...words.map((key, at) => files[at].name + '\r\n    ' + ui(key)), '',
        ui('editor.pack.readmeRun'), ui('editor.pack.run1'), ui('editor.pack.run2', { file: files[0].name }), ui('editor.pack.run3'), ui('editor.pack.run4'), ui('editor.pack.run5', { file: files[1].name }),
      ];
      return lines.join('\r\n') + '\r\n';
    },
  };

  const readingVersion = {
    PICTURE_MAX: 960,   // the longest side of an embedded picture, in pixels
    SKIP: 'script, style, template, noscript, iframe, canvas, input, select, textarea, hr, .speaker-notes, .slide-footer, [hidden], [aria-hidden="true"], [role="presentation"], [data-fx-runtime]',
    BLOCKS: 'div, p, ul, ol, li, table, figure, h1, h2, h3, h4, h5, h6, blockquote, section, article, aside, header, footer, nav, pre, img, video, audio, svg, figcaption, dl, button, .qr-code, [role="img"]',
    FORMATS: new Set(['B', 'STRONG', 'I', 'EM', 'MARK', 'SUB', 'SUP', 'CODE', 'S', 'U', 'SMALL']),
    // effects that only move or decorate their words: their words are read, no name in front
    QUIET: new Set(['kinetic', 'decode', 'split-flap', 'particles', 'parallax', 'fireworks', 'emoji-rain', 'scratch']),
    withNotes: false,

    /** Opens the window: what it is, Include the speaker notes, Save. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('reading.title'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' + exportScope.html() +
        '<label class="editor-check"><input type="checkbox" class="reading-notes"><span></span></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary reading-save"></button></div></div>';
      const box = grid.querySelector('.reading-box'), notes = box.querySelector('.reading-notes'), go = box.querySelector('.reading-save');
      const scope = exportScope.bind(box, { left: true, onChange: picked => { go.disabled = !picked.scenes.length; } });   // (the slides marked Skip are not in a reading version)
      box.querySelector('.editor-note').textContent = ui('reading.intro');
      notes.nextElementSibling.textContent = ui('reading.withNotes');
      notes.checked = this.withNotes;
      go.textContent = ui('reading.save');
      go.addEventListener('click', () => {
        const picked = scope.picked();
        if (!picked.scenes.length) return;
        this.withNotes = notes.checked;
        go.disabled = true;
        go.textContent = ui('reading.saving');
        this.build({ notes: notes.checked, scenes: picked.scenes }).then(html => {
          const fileName = currentFileName().replace(/\.html?$/i, '') + (picked.route ? '-' + exportScope.slugOf(picked.route.name) : '') + '-reading.html';
          downloadFile(fileName, html, 'text/html;charset=utf-8');
          editor.closeDialog();
          showToast(ui('reading.saved', { file: fileName }));
        }).catch(error => {
          go.disabled = false;
          go.textContent = ui('reading.save');
          showToast(ui('editor.saveFailed', { error: error && error.message ? error.message : String(error) }));
        });
      });
    },

    /** The reading version as the text of an HTML file (options.notes: with the speaker notes). */
    async build(options) {
      const model = editor.model;
      const assets = editor.modelAssets();
      const included = (options && options.scenes ? options.scenes : editor.modelScenes()).filter(scene => !scene.hasAttribute('data-skip')).map(scene => editorLanguages.bakedScene(scene));   // (the language shown in the editor, round 25A)   // (options.scenes: the slides chosen in the window)
      const ordered = included.filter(scene => !scene.hasAttribute('data-backup')).concat(included.filter(scene => scene.hasAttribute('data-backup')));
      const anchors = new Map(ordered.map((scene, index) => [scene.getAttribute('data-name'), 'slide-' + (index + 1)]));
      // the pictures first (scaled down once each), so the rest is written in one go
      const pictures = new Map();
      for (const scene of ordered) {
        const sources = Array.from(scene.querySelectorAll('img')).map(image => this.pictureUrl(image, assets));
        [scene].concat(Array.from(scene.querySelectorAll('[data-asset-background]'))).forEach(element => { if (element.getAttribute('data-asset-background')) sources.push(String(assetUrl(element.getAttribute('data-asset-background'), assets))); });   // (slide backgrounds too)
        for (const url of sources) if (url && !pictures.has(url)) pictures.set(url, await this.shrinkPicture(url));
      }
      // the reading version is in the language shown; a part without a translation keeps the original's language mark (round 26B)
      const shownLang = editorLanguages.code(), originalLang = (model.documentElement.getAttribute('lang') || 'en').toLowerCase();
      const context = { assets, pictures, anchors, notes: !!(options && options.notes), gaps: new Set(), fallbackLang: shownLang && shownLang !== originalLang ? originalLang : '' };
      // chapters: slides in a row with the same chapter title (the backup slides: one chapter of their own)
      const chapters = [];
      ordered.forEach((scene, index) => {
        const backup = scene.hasAttribute('data-backup');
        const title = backup ? ui('reading.backups') : (scene.getAttribute('data-title') || scene.getAttribute('data-name') || ui('reading.slide', { number: index + 1 }));
        const last = chapters[chapters.length - 1];
        if (last && last.title === title && last.backup === backup) last.slides.push([scene, index]);
        else chapters.push({ title, backup, slides: [[scene, index]] });
      });
      const deckTitle = (model.title || '').trim() || currentFileName().replace(/\.html?$/i, '');
      const lang = editorLanguages.code() || model.documentElement.getAttribute('lang') || document.documentElement.getAttribute('lang') || 'en';
      const contents = chapters.map((chapter, number) => '<li><a href="#chapter-' + (number + 1) + '">' + escapeHtml(chapter.title) + '</a>' +
        (chapter.slides.length > 1 ? ' <span class="count">(' + escapeHtml(ui('reading.slideCount', { count: chapter.slides.length })) + ')</span>' : '') + '</li>').join('\n');
      const body = chapters.map((chapter, number) => '<section class="chapter" aria-labelledby="chapter-' + (number + 1) + '">\n<h2 id="chapter-' + (number + 1) + '">' + escapeHtml(chapter.title) + '</h2>\n' +
        chapter.slides.map(([scene, index]) => this.slideHtml(scene, index, context)).join('\n') + '\n</section>').join('\n');
      const made = ui('reading.made', { date: new Date().toLocaleDateString(lang), count: ordered.length });
      return '<!doctype html>\n<html lang="' + escapeHtml(lang) + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
        '<meta name="color-scheme" content="light dark">\n<title>' + escapeHtml(deckTitle) + '</title>\n<style>\n' + this.css() + '\n</style>\n</head>\n<body>\n' +
        '<header>\n<h1>' + escapeHtml(deckTitle) + '</h1>\n<p class="meta">' + escapeHtml(made) + '</p>\n</header>\n' +
        '<nav aria-labelledby="contents">\n<h2 id="contents">' + escapeHtml(ui('reading.contents')) + '</h2>\n<ol>\n' + contents + '\n</ol>\n</nav>\n' +
        '<main>\n' + body + '\n</main>\n</body>\n</html>\n';
    },

    /** The style of the reading version: plain and readable, light or dark as the system is, and for paper. */
    css() {
      return [
        ':root { color-scheme: light dark; --text: #1c1c21; --muted: #55555f; --back: #ffffff; --line: #cfd0d8; --soft: #f2f3f6; --link: #0b57d0; }',
        '@media (prefers-color-scheme: dark) { :root { --text: #ececf1; --muted: #b4b4c0; --back: #16161b; --line: #43434e; --soft: #22222a; --link: #8ab4f8; } }',
        'body { margin: 0 auto; max-width: 46rem; padding: 2rem 1.25rem 4rem; font: 1.0625rem/1.6 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: var(--text); background: var(--back); }',
        'h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 .5rem; }',
        'h2 { font-size: 1.5rem; line-height: 1.25; margin: 2.5rem 0 .75rem; padding-top: 1rem; border-top: 2px solid var(--line); }',
        'h3 { font-size: 1.2rem; line-height: 1.3; margin: 2rem 0 .5rem; }',
        'h4 { font-size: 1.05rem; margin: 1.25rem 0 .35rem; }',
        'a { color: var(--link); } a:focus-visible { outline: 3px solid var(--link); outline-offset: 2px; }',
        '.meta, .count, .effect, figcaption { color: var(--muted); }',
        '.effect { font-style: italic; margin-bottom: .25rem; }',
        'img { display: block; max-width: 100%; height: auto; border-radius: 4px; }',
        'figure { margin: 1rem 0; } figcaption { font-size: .95rem; margin-top: .3rem; }',
        '.no-description { font-style: italic; }',
        '.not-included { color: var(--muted); font-size: .95rem; font-style: italic; margin: .75rem 0; }',
        'figure.background { border-left: 4px solid var(--line); padding-left: .75rem; }',
        'tfoot td, tfoot th { font-weight: 600; background: var(--soft); }',
        'table { border-collapse: collapse; width: 100%; margin: .75rem 0 1.25rem; font-variant-numeric: tabular-nums; }',
        'caption { text-align: left; font-weight: 600; padding-bottom: .35rem; }',
        'th, td { border: 1px solid var(--line); padding: .35rem .6rem; text-align: left; vertical-align: top; }',
        'thead th { background: var(--soft); }',
        'blockquote { margin: 1rem 0; padding: .25rem 1rem; border-left: 4px solid var(--line); }',
        'pre { white-space: pre-wrap; overflow-wrap: anywhere; background: var(--soft); padding: .75rem; border-radius: 4px; }',
        '.notes { margin: 1rem 0; padding: .25rem 1rem .5rem; border-left: 4px solid var(--line); background: var(--soft); }',
        '.transcript { margin: .75rem 0 1.25rem; padding: .25rem 1rem .5rem; border-left: 4px solid var(--line); } .transcript p { margin: .3rem 0; } .time { display: inline-block; min-width: 3.2rem; color: var(--muted); font-variant-numeric: tabular-nums; }',
        '@media print { :root { --text: #000; --muted: #333; --back: #fff; --line: #999; --soft: #eee; --link: #000; }',
        '  body { max-width: none; padding: 0; font-size: 11pt; } nav { break-after: page; } h2 { border-top: 0; }',
        '  h2, h3, h4, caption { break-after: avoid; } figure, img, tr, .notes, blockquote { break-inside: avoid; } img { max-height: 10cm; width: auto; } a { text-decoration: none; } }',
      ].join('\n');
    },

    /** One slide: its heading (h3), its texts in reading order, its speaker notes when asked. */
    slideHtml(scene, index, context) {
      const title = Array.from(scene.querySelectorAll('h1, h2')).concat(Array.from(scene.querySelectorAll('h3'))).find(heading => !heading.closest(this.SKIP) && this.text(heading));
      const heading = title ? this.text(title, true) : (scene.getAttribute('data-title') || ui('reading.slide', { number: index + 1 }));
      const headingLang = title ? title.getAttribute('lang') : (context.fallbackLang && deckLanguages.translationOf(scene, editorLanguages.code()) !== null ? editorLanguages.code() : null);   // (its own language when it differs from the slide's)
      context.title = title || null;
      context.gaps = new Set();   // what this slide has that the reading version cannot show (one short note at its end)
      scene.querySelectorAll('iframe, canvas').forEach(frame => { if (!(frame.parentElement && frame.parentElement.closest(this.SKIP))) context.gaps.add('embedded'); });
      const content = this.backgroundHtml(scene, context) + Array.from(scene.childNodes).map(node => this.nodeHtml(node, context)).join('');
      let notes = '';
      const aside = scene.querySelector(':scope > .speaker-notes');
      if (context.notes && aside) {
        const lines = Array.from(aside.querySelectorAll('p, li')).map(line => this.inlineHtml(line)).filter(Boolean);
        if (!lines.length && this.text(aside)) lines.push(escapeHtml(this.text(aside)));
        if (lines.length) notes = '<div class="notes"' + (aside.getAttribute('lang') ? ' lang="' + escapeHtml(aside.getAttribute('lang')) + '"' : '') + '>\n<h4>' + escapeHtml(ui('reading.notes')) + '</h4>\n' + lines.map(line => '<p>' + line + '</p>').join('\n') + '\n</div>\n';
      }
      const gaps = context.gaps.size ? '<p class="not-included">' + escapeHtml(ui('reading.notIncluded', { list: Array.from(context.gaps).map(gap => ui('reading.gap_' + gap)).join(', ') })) + '</p>\n' : '';
      return '<section class="slide"' + (context.fallbackLang ? ' lang="' + escapeHtml(context.fallbackLang) + '"' : '') + ' aria-labelledby="' + context.anchors.get(scene.getAttribute('data-name')) + '">\n<h3 id="' + context.anchors.get(scene.getAttribute('data-name')) + '"' + (headingLang ? ' lang="' + escapeHtml(headingLang) + '"' : '') + '>' +
        escapeHtml((index + 1) + '. ' + heading) + '</h3>\n' + content + gaps + notes + '</section>';
    },

    /** The words of an element, spaces tidied (spaced: also a word break between elements side by side and at a line break, for headings). */
    text(element, spaced) {
      if (!element) return '';
      if (!spaced) return element.textContent.replace(/\s+/g, ' ').trim();
      const label = (element.getAttribute('aria-label') || '').trim();
      if (label) return label.replace(/\s+/g, ' ');   // (a heading read as one word, e.g. letters in spans: its label says it)
      const single = node => node && node.nodeType === Node.ELEMENT_NODE && node.textContent.trim().length === 1;   // (one letter each: one word)
      const parts = [];
      // two elements side by side (the lines of a split heading) and a line break are word breaks, even with no space between them in the file
      const walk = node => {
        if (node.nodeType === Node.TEXT_NODE) parts.push(node.data);
        else if (node.nodeType === Node.ELEMENT_NODE) {
          const before = node.previousSibling;
          if (node.localName === 'br' || (before && before.nodeType === Node.ELEMENT_NODE && !(this.FORMATS.has(before.tagName) && this.FORMATS.has(node.tagName)) && !(single(before) && single(node)))) parts.push(' ');   // (as inlineHtml: bold next to italic stays one word)
          node.childNodes.forEach(walk);
        }
      };
      element.childNodes.forEach(walk);
      return parts.join('').replace(/\s+/g, ' ').trim();
    },

    /** The HTML for a node in reading order (a block, or loose text as a paragraph). */
    nodeHtml(node, context) {
      if (node.nodeType === Node.TEXT_NODE) return node.data.trim() ? '<p>' + escapeHtml(node.data.replace(/\s+/g, ' ').trim()) + '</p>\n' : '';
      if (node.nodeType !== Node.ELEMENT_NODE || node.matches(this.SKIP)) return '';
      return this.elementHtml(node, context);
    },
    childrenHtml(element, context) { return Array.from(element.childNodes).map(node => this.nodeHtml(node, context)).join(''); },
    hasBlocks(element) { return !!element.querySelector(this.BLOCKS); },

    /** An element with a background picture (a slide, or a block): the picture as a figure with its description, before its content. */
    elementHtml(element, context) {
      const background = element.hasAttribute('data-asset-background') ? this.backgroundHtml(element, context) : '';
      return background + this.elementBody(element, context);
    },
    /** The background picture of an element (data-asset-background) as a figure: description from data-background-alt, else marked as having none. */
    backgroundHtml(element, context) {
      const name = element.getAttribute('data-asset-background');
      if (!name) return '';
      const small = context.pictures.get(String(assetUrl(name, context.assets)));
      if (!small) { context.gaps.add('picture'); return ''; }
      const alt = (element.getAttribute('data-background-alt') || '').replace(/\s+/g, ' ').trim();
      return '<figure class="background"><img src="' + escapeHtml(small) + '" alt="' + escapeHtml(alt) + '"><figcaption' + (alt ? '' : ' class="no-description"') + '>' + escapeHtml(alt ? ui('reading.backgroundOf', { description: alt }) : ui('reading.backgroundNone')) + '</figcaption></figure>\n';
    },
    /** The words a drawing (svg) says: its label, its title and description, the words drawn in it; '' for an icon or decoration. */
    svgWords(svg) {
      const words = [];
      const label = (svg.getAttribute('aria-label') || '').trim();
      if (label) words.push(label);
      const byId = (svg.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => { const target = svg.ownerDocument.getElementById(id); return target ? target.textContent.replace(/\s+/g, ' ').trim() : ''; }).filter(Boolean);
      words.push(...byId);
      ['title', 'desc'].forEach(name => { const node = svg.querySelector(':scope > ' + name); if (node && node.textContent.trim()) words.push(node.textContent.replace(/\s+/g, ' ').trim()); });
      const drawn = Array.from(svg.querySelectorAll('text')).map(node => node.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
      return { described: Array.from(new Set(words)), drawn };
    },
    /** A drawing: what it says (label, title, description), the words drawn in it; without any of these only a note when it is a real drawing, not an icon. */
    svgHtml(svg, context) {
      const { described, drawn } = this.svgWords(svg);
      if (!described.length && !drawn.length) {
        const box = String(svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        const width = box.length === 4 ? box[2] : Number(svg.getAttribute('width')) || 0;
        if (width >= 60 && !svg.closest('.shape, .icon-art, .logo, button')) context.gaps.add('drawing');   // (an icon or a shape is decoration; a big drawing is content)
        return '';
      }
      return (described.length ? '<p class="drawing">' + escapeHtml(ui('reading.drawing', { description: described.join('. ') })) + '</p>\n' : '') +
        (drawn.length ? '<p class="drawing">' + escapeHtml(ui('reading.drawingWords', { words: drawn.join(', ') })) + '</p>\n' : '');
    },
    /** A figure: its content, then its caption as the figure's own caption. */
    figureHtml(figure, context) {
      const caption = figure.querySelector(':scope > figcaption');
      const image = figure.querySelector(':scope > img');
      if (image && !figure.querySelector(':scope > :not(img):not(figcaption)')) return this.pictureHtml(image, context, caption ? this.inlineHtml(caption) : '');   // (a picture with its caption: one figure)
      const inner = Array.from(figure.childNodes).filter(node => node !== caption).map(node => this.nodeHtml(node, context)).join('');
      const words = caption ? this.inlineHtml(caption) : '';
      return inner || words ? '<figure>' + inner + (words ? '<figcaption>' + words + '</figcaption>' : '') + '</figure>\n' : '';
    },
    /** An element's reading by its kind (a poll, an effect, a drawing, a list, a table, a picture, a container). */
    elementBody(element, context) {
      const tag = element.tagName;
      if (element.matches('.fx-poll-list')) return this.pollHtml(element, Array.from(element.querySelectorAll('.fx-poll')));
      if (element.matches('figure.chart, .chart') && element.querySelector('table')) return this.chartHtml(element);
      const effect = effects.find(candidate => element.matches(candidate.selector));
      if (effect) {
        const reader = this.EFFECT_READERS[effect.name];
        const made = reader ? reader.call(this, element, effectTitle(effect), context) : '';
        if (made) return made;
        if (!this.QUIET.has(effect.name)) {
          const words = this.blockHtml(element, context);
          if (!words) { context.gaps.add('effect'); return ''; }   // (an effect with no words in it: nothing to read)
          return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name: effectTitle(effect) })) + '</p>\n' + words;
        }
      }
      if (element.getAttribute('role') === 'img' && element.getAttribute('aria-label')) return '<p>' + escapeHtml(element.getAttribute('aria-label')) + '</p>\n';   // (a drawing with words for screen readers: those words)
      if (tag === 'svg' || tag === 'SVG') return this.svgHtml(element, context);
      if (tag === 'FIGURE') return this.figureHtml(element, context);
      if (/^H[1-6]$/.test(tag)) return element === context.title || !this.text(element) ? '' : '<h4>' + this.inlineHtml(element) + '</h4>\n';
      if (tag === 'UL' || tag === 'OL') {
        const items = Array.from(element.children).filter(item => item.tagName === 'LI' && !item.matches(this.SKIP)).map(item => this.hasBlocks(item) ? this.childrenHtml(item, context) : this.inlineHtml(item)).filter(Boolean);
        const kind = tag === 'OL' ? 'ol' : 'ul';
        return items.length ? '<' + kind + '>\n' + items.map(item => '<li>' + item + '</li>').join('\n') + '\n</' + kind + '>\n' : '';
      }
      if (tag === 'TABLE') return this.tableHtml(element);
      if (tag === 'IMG') return this.pictureHtml(element, context);
      if (tag === 'VIDEO' || tag === 'AUDIO') {
        context.gaps.add('media');
        const name = element.getAttribute('aria-label') || element.getAttribute('title') || String(element.getAttribute('data-asset') || '').split('/').pop() || '';
        return '<p>' + escapeHtml(ui(tag === 'VIDEO' ? 'reading.video' : 'reading.sound', { name })) + '</p>\n' + this.transcriptHtml(element, context);
      }
      if (element.matches('.qr-code')) {
        const link = element.getAttribute('data-qr') || '';
        return link ? '<p>' + escapeHtml(ui('reading.qr')) + ' ' + this.linkHtml(link, escapeHtml(link)) + '</p>\n' : '';
      }
      if (tag === 'PRE') return '<pre>' + escapeHtml(element.textContent.replace(/^\n+|\s+$/g, '')) + '</pre>\n';
      if (tag === 'BLOCKQUOTE') return '<blockquote>\n' + this.blockHtml(element, context) + '</blockquote>\n';
      return this.blockHtml(element, context);
    },
    /** The captions of a video or sound as a transcript under it: one line a cue, with its time (round 19A). */
    transcriptHtml(media, context) {
      const track = media.querySelector(':scope > track[data-asset]');
      const cues = track ? mediaCaptions.cuesOfTrack(track, context.assets) : [];
      if (!cues.length) return '';
      const time = seconds => {
        const whole = Math.floor(seconds), hours = Math.floor(whole / 3600), rest = String(whole % 60).padStart(2, '0');
        return hours ? hours + ':' + String(Math.floor(whole / 60) % 60).padStart(2, '0') + ':' + rest : Math.floor(whole / 60) + ':' + rest;
      };
      return '<div class="transcript">\n<h4>' + escapeHtml(ui('reading.transcript')) + '</h4>\n' +
        cues.map(cue => '<p><span class="time">' + time(cue.start) + '</span> ' + escapeHtml(cue.text).replace(/\n/g, '<br>') + '</p>').join('\n') + '\n</div>\n';
    },
    /** A container: its parts one after another, or (only words inside) one paragraph. */
    blockHtml(element, context) {
      if (this.hasBlocks(element)) return this.childrenHtml(element, context);
      const inner = this.inlineHtml(element);
      if (!inner) return '';
      const target = element.getAttribute('data-goto');
      return '<p>' + (target && context.anchors.has(target) ? '<a href="#' + context.anchors.get(target) + '">' + inner + '</a>' : inner) + '</p>\n';
    },
    /** The words of an element with their bold, italics and links; two parts side by side get a space between them. */
    inlineHtml(element) {
      let html = '', afterElement = false, afterTag = '';
      element.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) { html += escapeHtml(node.data); afterElement = false; return; }
        if (node.nodeType !== Node.ELEMENT_NODE || node.matches(this.SKIP) || node.tagName.toLowerCase() === 'svg') return;
        if (node.tagName === 'BR') { html += '<br>'; afterElement = false; return; }
        const inner = this.inlineHtml(node);
        if (!inner) return;
        if (afterElement && !(this.FORMATS.has(afterTag) && this.FORMATS.has(node.tagName))) html += ' ';
        const tag = node.tagName.toLowerCase();
        if (this.FORMATS.has(node.tagName)) html += '<' + tag + '>' + inner + '</' + tag + '>';
        else if (tag === 'a' && node.getAttribute('href')) html += this.linkHtml(node.getAttribute('href'), inner);
        else html += inner;
        afterElement = true;
        afterTag = node.tagName;
      });
      html = html.replace(/\s+/g, ' ').replace(/^(\s|<br>)+|(\s|<br>)+$/g, '');
      const own = element.getAttribute('lang');   // a part in a language of its own says so (round 26B)
      return own && html ? '<span lang="' + escapeHtml(own) + '">' + html + '</span>' : html;
    },
    /** A link to the web or an e-mail address (other addresses: only the words). */
    linkHtml(href, inner) {
      return /^(https?:|mailto:)/i.test(href.trim()) ? '<a href="' + escapeHtml(href.trim()) + '">' + inner + '</a>' : inner;
    },

    /* ---- Pictures ---- */
    pictureUrl(image, assets) {
      const path = image.getAttribute('data-asset');
      return path ? String(assetUrl(path, assets)) : (image.getAttribute('src') || '');
    },
    /** A picture as a smaller data: URL (its longest side PICTURE_MAX); a small or vector picture as it is; null when it cannot be read. */
    async shrinkPicture(url) {
      if (!/^data:image\//i.test(url)) return null;   // (a picture elsewhere on the web or the disk: not in an offline file)
      if (/^data:image\/svg/i.test(url) && url.length < 150000) return url;
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const width = image.naturalWidth || 800, height = image.naturalHeight || 600;
        const scale = Math.min(1, this.PICTURE_MAX / Math.max(width, height));
        if (scale === 1 && url.length < 250000) return url;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        let small = canvas.toDataURL('image/webp', .82);
        if (!/^data:image\/webp/.test(small)) small = canvas.toDataURL('image/png');   // (a browser without WebP: PNG keeps see-through parts)
        return small.length < url.length ? small : url;
      } catch (error) {
        return null;
      }
    },
    pictureHtml(image, context, caption) {
      const small = context.pictures.get(this.pictureUrl(image, context.assets));
      const alt = (image.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
      if (!small) { context.gaps.add('picture'); return '<p>' + escapeHtml(ui('reading.pictureMissing', { description: alt || ui('reading.noDescription') })) + '</p>\n'; }
      return '<figure><img src="' + escapeHtml(small) + '" alt="' + escapeHtml(alt) + '"' + (image.getAttribute('lang') ? ' lang="' + escapeHtml(image.getAttribute('lang')) + '"' : '') + '>' + (caption ? '<figcaption>' + caption + '</figcaption>' : alt ? '' : '<figcaption class="no-description">' + escapeHtml(ui('reading.noDescription')) + '</figcaption>') + '</figure>\n';
    },

    /* ---- Tables ---- */
    /** A table with its structure: head, body groups and foot as written, column and row spans, header scopes. A table with
        no head and no header cell at all gets its first row as the header row (a row that is all header cells too). */
    tableHtml(table, caption) {
      const usable = rows => Array.from(rows).filter(row => !row.matches(this.SKIP) && row.cells.length);
      let head = table.tHead ? usable(table.tHead.rows) : [];
      let bodies = Array.from(table.tBodies).map(body => usable(body.rows)).filter(rows => rows.length);
      const foot = table.tFoot ? usable(table.tFoot.rows) : [];
      const loose = usable(Array.from(table.children).filter(child => child.tagName === 'TR'));   // (rows outside any group)
      if (loose.length) bodies.unshift(loose);
      if (!head.length && bodies.length) {
        const first = bodies[0][0], hasHeaders = Array.from(table.querySelectorAll('th')).length > 0;
        if (Array.from(first.cells).every(cell => cell.tagName === 'TH') || !hasHeaders) { head = [first]; bodies[0] = bodies[0].slice(1); }
      }
      bodies = bodies.filter(rows => rows.length);
      if (!head.length && !bodies.length && !foot.length) return '';
      const cell = (node, inHead) => {
        const header = node.tagName === 'TH' || inHead;
        const given = (node.getAttribute('scope') || '').toLowerCase();
        const scope = ['row', 'col', 'rowgroup', 'colgroup'].includes(given) ? given : inHead ? (node.colSpan > 1 ? 'colgroup' : 'col') : (node.rowSpan > 1 ? 'rowgroup' : 'row');
        const tag = header ? 'th' : 'td';
        return '<' + tag + (header ? ' scope="' + scope + '"' : '') + (node.colSpan > 1 ? ' colspan="' + node.colSpan + '"' : '') + (node.rowSpan > 1 ? ' rowspan="' + node.rowSpan + '"' : '') + '>' + this.inlineHtml(node) + '</' + tag + '>';
      };
      const rowHtml = (row, inHead) => '<tr>' + Array.from(row.cells).map(node => cell(node, inHead)).join('') + '</tr>';
      const tableCaption = caption || this.text(table.querySelector('caption'));
      return '<table>' + (tableCaption ? '<caption>' + escapeHtml(tableCaption) + '</caption>' : '') + '\n' +
        (head.length ? '<thead>\n' + head.map(row => rowHtml(row, true)).join('\n') + '\n</thead>\n' : '') +
        bodies.map(rows => '<tbody>\n' + rows.map(row => rowHtml(row, false)).join('\n') + '\n</tbody>\n').join('') +
        (foot.length ? '<tfoot>\n' + foot.map(row => rowHtml(row, false)).join('\n') + '\n</tfoot>\n' : '') + '</table>\n';
    },
    /** A table from rows of plain values: columns (the header), rows ([first cell (a row header), other cells]). */
    dataTableHtml(caption, columns, rows) {
      if (!rows.length) return '';
      return '<table><caption>' + escapeHtml(caption) + '</caption>\n<thead>\n<tr>' + columns.map(column => '<th scope="col">' + escapeHtml(column) + '</th>').join('') + '</tr>\n</thead>\n<tbody>\n' +
        rows.map(row => '<tr><th scope="row">' + escapeHtml(row[0]) + '</th>' + row.slice(1).map(value => '<td>' + escapeHtml(value) + '</td>').join('') + '</tr>').join('\n') + '\n</tbody>\n</table>\n';
    },
    /** "42 %" of the total, one decimal at most. */
    shareText(value, total) { return total ? (Math.round(value / total * 1000) / 10) + '%' : ''; },
    /** A chart (figure.chart): its rows as a table, under the kind of chart. */
    chartHtml(figure) {
      const rows = chartRowsOf(figure);
      const unit = figure.getAttribute('data-unit') || '';
      const kind = figure.getAttribute('data-chart') || 'bar';
      const kindName = ui(kind === 'line' ? 'editor.chartLine' : kind === 'pie' ? 'editor.chartPie' : kind === 'hbar' ? 'editor.chartBarsH' : 'editor.chartBar');
      const caption = this.text(figure.querySelector('figcaption')) || kindName;
      const total = rows.reduce((sum, row) => sum + Math.max(0, row.value), 0);   // (a pie leaves negative numbers out, like the chart)
      const columns = [ui('reading.colItem'), ui('reading.colValue') + (unit ? ' (' + unit + ')' : '')].concat(kind === 'pie' ? [ui('reading.colShare')] : []);
      return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name: kindName })) + '</p>\n' +
        this.dataTableHtml(caption, columns, rows.map(row => [row.label + (row.highlight ? ' (' + ui('reading.highlighted') + ')' : ''), row.valueText].concat(kind === 'pie' ? [row.value < 0 ? ui('chart.negativeNotShown') : this.shareText(row.value, total)] : [])));
    },
    /** Poll bars: answer, votes and share. */
    pollHtml(element, polls) {
      const rows = polls.map(poll => [this.text(poll.querySelector('.poll-label')), this.text(poll.querySelector('.poll-votes'))]).filter(row => row[0] || row[1]);
      const figures = pollFigures(rows.map(row => pollVotes(row[1])));   // (the live poll's own counting: same parser, rounding, share and winner)
      return this.dataTableHtml(ui('reading.poll'), [ui('reading.colAnswer'), ui('reading.colVotes'), ui('reading.colShare')],
        rows.map((row, index) => [row[0] + (figures.winners[index] ? ' (' + ui('reading.winner') + ')' : ''), row[1], figures.percents[index] + '%']));
    },
    /** One number with its label (waffle, gauge, odometer): a table of one row. */
    oneValueHtml(name, label, value) {
      if (!value) return '';
      return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colValue')], [[label || name, value]]);
    },

    /** Data effects as tables and effects that need a sentence, by effect name (the authored HTML is the end state). */
    EFFECT_READERS: {
      donut(element, name) {
        const rows = Array.from(element.querySelectorAll('.fx-donut-data li')).map(item => [this.text(item.querySelector('b')), this.text(item.querySelector('span'))]);
        const total = rows.reduce((sum, row) => sum + effectNumber(row[1]), 0);   // (the ring's own numbers: effectNumber)
        return this.dataTableHtml(this.text(element.querySelector('.fx-donut-caption')) || name, [ui('reading.colItem'), ui('reading.colValue'), ui('reading.colShare')], rows.map(row => row.concat([this.shareText(effectNumber(row[1]), total)])));
      },
      'bar-race'(element, name) {
        const table = element.querySelector('table');
        return table ? '<p class="effect">' + escapeHtml(ui('reading.barRace')) + '</p>\n' + this.tableHtml(table, name) : '';
      },
      waffle(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-waffle-label')), this.text(element.querySelector('.fx-waffle-big'))); },
      gauge(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-gauge-label')), this.text(element.querySelector('.fx-gauge-value'))); },
      odometer(element, name) { return this.oneValueHtml(name, this.text(element.querySelector('.fx-odometer-label')), this.text(element.querySelector('.fx-odometer-number'))); },
      'line-draw'(element, name) {
        const rows = Array.from(element.querySelectorAll('li')).map(item => [this.text(item.querySelector('span')), this.text(item.querySelector('b')), item.getAttribute('data-callout') || '']);
        return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colValue'), ui('reading.colNote')], rows);
      },
      funnel(element, name) {
        const rows = Array.from(element.querySelectorAll('li')).map(item => [this.text(item.querySelector('b')), this.text(item.querySelector('span'))]);
        const first = rows.length ? effectNumber(rows[0][1]) : 0;
        return this.dataTableHtml(name, [ui('reading.colStage'), ui('reading.colValue'), ui('reading.colOfFirst')], rows.map(row => row.concat([this.shareText(effectNumber(row[1]), first)])));
      },
      heatmap(element, name) {
        const levels = String(element.getAttribute('data-levels') || '').replace(/[^0-9]/g, '');
        if (!levels) return '';
        const rows = [];
        for (let start = 0; start < levels.length; start += 7) rows.push([ui('reading.week', { number: rows.length + 1 })].concat(levels.slice(start, start + 7).split('')));
        const columns = [ui('reading.colWeek')].concat([1, 2, 3, 4, 5, 6, 7].map(number => ui('reading.day', { number })));
        return this.dataTableHtml(ui('reading.heatmap', { name }), columns, rows.map(row => row.concat(new Array(8 - row.length).fill(''))));
      },
      multiples(element, name) {   // (every panel by period, a blank period stays empty: the full table the slide itself does not print)
        const labels = multiplesLabels(element);
        const panels = multiplesPanels(element), width = Math.max(labels.length, ...panels.map(panel => panel.tokens.length));
        const head = [ui('reading.colItem')].concat(Array.from({ length: width }, (value, at) => labels[at] || String(at + 1)));
        return this.dataTableHtml(name, head, panels.map(panel => [panel.title].concat(Array.from({ length: width }, (value, at) => panel.tokens[at] || ''))));
      },
      waterfall(element, name) {   // (every bar with its change and the running total; the one computed total, as the chart shows it)
        const rows = waterfallRows(element).map(row => {
          const label = this.text(row.item.querySelector('b')), note = this.text(row.item.querySelector('em'));
          const change = row.kind === 'start' || row.kind === 'total' ? chartNumber(row.to) : (row.to - row.from >= 0 ? '+' : '−') + chartNumber(Math.abs(row.to - row.from));
          return [label, change, chartNumber(row.to), note];
        });
        return this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colChange'), ui('reading.colRunning'), ui('reading.colNote')], rows);
      },
      'what-if'(element, name) {   // (the baseline and each preset: the slider's number and every measure; the slider itself is a way to see more)
        const { parts, input, measures } = whatIfChecks(element), slider = parts.model.slider;
        if (!slider) return '';
        const rowOf = (label, index) => [label, input.look.format(slider.at(index), input.decimals)].concat(measures.map(measure => measure.look.format(measure.values[index], measure.decimals)));
        const rows = [rowOf(ui('reading.baseline'), slider.baseIndex)].concat(parts.presets.map(preset => rowOf(preset.label + (preset.text ? ' (' + preset.text + ')' : ''), slider.indexOf(parseWrittenNumber(preset.text).value))));
        const intro = ui('reading.whatif', { input: parts.rowLabel || slider.name, from: input.look.format(slider.lo, input.decimals), to: input.look.format(slider.hi, input.decimals), step: chartNumber(slider.step), base: input.look.format(slider.at(slider.baseIndex), input.decimals) });
        return '<p class="effect">' + escapeHtml(ui('reading.effectLabel', { name })) + ' ' + escapeHtml(intro) + '</p>\n' +
          this.dataTableHtml(name, [ui('reading.colItem'), parts.rowLabel || slider.name].concat(measures.map(measure => measure.label)), rows);
      },
      interval(element, name) {   // (every row with its group, estimate and ends; the reference line in words)
        let group = '';
        const rows = [];
        intervalRows(element).forEach(row => {
          if (row.group) { group = row.label; return; }
          rows.push([row.label, group, row.estimate.text, row.low.text, row.high.text]);
        });
        const reference = intervalReference(element);
        return (reference ? '<p class="effect">' + escapeHtml(ui('reading.intervalRef', { value: chartNumber(reference.value), label: reference.label ? ' (' + reference.label + ')' : '' })) + '</p>\n' : '') +
          this.dataTableHtml(name, [ui('reading.colItem'), ui('reading.colGroup'), ui('reading.colEstimate'), ui('reading.colLow'), ui('reading.colHigh')], rows);
      },
      poll(element) { return element.closest('.fx-poll-list') ? '' : this.pollHtml(element, [element]); },
      ranking(element, name) {
        const rows = Array.from(element.querySelectorAll('.rank-row')).map((row, index) => [String(index + 1), this.text(row.querySelector('.rank-name')), this.text(row.querySelector('.rank-note'))]);
        return this.dataTableHtml(name, [ui('reading.colRank'), ui('reading.colItem'), ui('reading.colNote')], rows);
      },
      wheel(element, name) {
        const names = Array.from(element.querySelectorAll('.wheel-names li')).map(item => this.text(item)).filter(Boolean);
        return names.length ? '<p>' + escapeHtml(ui('reading.effectWith', { name }) + ' ' + names.join(', ') + '.') + '</p>\n' : '';
      },
      'word-cloud'(element, name) {
        const words = Array.from(element.querySelectorAll('li')).map((item, index) => ({ word: this.text(item), weight: Number(item.getAttribute('data-weight')) || 1, index })).filter(item => item.word);
        words.sort((a, b) => b.weight - a.weight || a.index - b.index);
        return words.length ? '<p>' + escapeHtml(ui('reading.wordCloud', { name }) + ' ' + words.map(item => item.word).join(', ') + '.') + '</p>\n' : '';
      },
    },
  };

  /* ---- Captions… (Element tab of a video or sound; round 19A) ----
     A .vtt or .srt file chosen here is read by mediaCaptions.parse (tags stripped) and kept as a clean WebVTT file in the
     ASSETS block (img/<slide>-<file>.vtt), named by a <track kind="captions" data-asset="…"> inside the video or sound.
     Choosing again replaces it; Remove captions takes the track away (the file leaves the presentation when it is saved).
     Each is one undo step. While presenting: C or CC (mediaCaptions, section 7); the reading version lists a transcript. */
  const editorCaptions = {
    /** The video or sound of a selected block (null when it is something else). */
    mediaOf(element) {
      const kind = element ? editorCanvas.kindOf(element) : '';
      return kind === 'video' || kind === 'sound' ? (element.matches('video, audio') ? element : element.querySelector('video, audio')) : null;
    },
    /** The Captions part of the Element tab: what the media has, and the buttons. */
    sectionHtml(media, disabled) {
      const track = media.querySelector(':scope > track[data-asset]');
      const count = track ? mediaCaptions.cuesOfTrack(track, editor.modelAssets()).length : 0;
      return '<h4 data-ui="editor.captionsSection"></h4>' +
        '<p class="editor-note">' + escapeHtml(count ? ui('editor.captionsHave', { count }) : ui('editor.captionsNone')) + '</p>' +
        '<div class="editor-buttons">' + (track ? '<button data-action="captions-edit"' + disabled + ' data-ui="cmd.captionsEdit"></button>' : '') +   // (round 23A)
        '<button data-action="captions"' + disabled + ' data-ui="' + (track ? 'editor.captionsReplace' : 'editor.captionsButton') + '"></button>' +
        (track ? '<button data-action="captions-remove"' + disabled + ' data-ui="editor.captionsRemove"></button>' : '') + '</div>' +
        (track ? this.placeHtml(media, disabled) : '') +
        '<p class="editor-note is-tip">' + escapeHtml(ui('editor.captionsNote')) + '</p>';
    },
    /** Caption place (round 22B): below the media (the default when it fits), the top or the bottom of the slide, kept as data-caption-place on the media; and the switch of the long-cue preview on the canvas. */
    placeHtml(media, disabled) {
      const current = media.getAttribute('data-caption-place') || '';
      const option = (value, label) => '<option value="' + value + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>';
      return editor.field('editor.captionsPlace', '<select data-element-field="captionPlace"' + disabled + '>' + option('', 'editor.captionsPlaceAuto') + option('below', 'editor.captionsPlaceBelow') + option('top', 'editor.captionsPlaceTop') + option('bottom', 'editor.captionsPlaceBottom') + '</select>', ui('editor.captionsPlaceNote')) +
        '<label class="editor-check"><input type="checkbox" data-caption-preview' + (this.preview ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.captionsPreview')) + '</span></label>';
    },
    preview: true,   // a long caption is drawn on the canvas at the chosen place (never saved)
    /** The preview switch was clicked. */
    setPreview(on) { this.preview = !!on; editorCanvas.drawSelection(); },
    /** The long-cue preview: a real caption box in the canvas overlay (not part of the slide) at the place the media's choice gives, with its longest cue (or a sample). */
    drawPreview() {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      overlay.querySelectorAll('.editor-caption-preview').forEach(old => old.remove());
      const selected = editorCanvas.selected, media = this.mediaOf(selected);
      if (!media || !this.preview || !editorCanvas.scene || !editorCanvas.scene.contains(selected)) return;
      const track = media.querySelector(':scope > track[data-asset]');
      if (!track) return;
      const cues = mediaCaptions.cuesOfTrack(track, editor.modelAssets()).map(cue => cue.text).filter(Boolean);
      let words = cues.reduce((best, text) => text.length > best.length ? text : best, '');
      if (words.length < 70) words = ui('editor.captionsPreviewSample');
      words = words.replace(/\s+/g, ' ').slice(0, 300);
      const box = document.createElement('div');
      box.className = 'media-captions is-shown editor-caption-preview';
      box.setAttribute('aria-hidden', 'true');
      const line = document.createElement('span');
      line.textContent = words;
      box.appendChild(line);
      box.toggleAttribute('data-long', words.length > 180);
      overlay.appendChild(box);
      const measure = width => { box.style.setProperty('--cap-w', Math.round(width) + 'px'); return { width: box.offsetWidth, height: box.offsetHeight }; };
      mediaCaptions.setSpot(box, mediaCaptions.spot(media.getAttribute('data-caption-place') || '', editorCanvas.boxInStage(selected), { width: CONFIG.stage.width, height: CONFIG.stage.height }, measure));
    },
    /** Captions…: the file chooser, then the file is read and kept. */
    choose(media) {
      if (!media || editorCanvas.locked()) return;
      showToast(ui('editor.captionsChoose'));
      editorCanvas.pickFile('.vtt,.srt,text/vtt,application/x-subrip,text/plain', file => this.take(media, file));
    },
    /** The chosen file: read, checked for cues, then kept. */
    take(media, file) {
      if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.captionsTooBig', { file: file.name })); return; }
      file.text().then(text => {
        const cues = mediaCaptions.parse(text);
        if (!cues.length) { showToast(ui('editor.captionsEmpty', { file: file.name })); return; }
        editor.whenModelFree().then(free => { if (free) this.apply(media, file.name, cues); else showToast(ui('editor.captionsBusy')); });
      }).catch(() => showToast(ui('editor.captionsEmpty', { file: file.name })));
    },
    /** The cues become the media's captions (one undo step). */
    apply(media, fileName, cues) {
      if (!media.isConnected) return;
      this.change(ui('editor.historyCaptions'), () => this.setTrack(media, fileName, cues));
      showToast(ui('editor.captionsAdded', { count: cues.length }));
    },
    /** Inside a change: the cues are kept as a WebVTT file in the ASSETS block and named by the media's one <track> (an old track goes). */
    setTrack(media, fileName, cues) {
      const assets = editor.modelAssets();
      const dataUrl = mediaCaptions.dataUrlOf(mediaCaptions.toVtt(cues));
      const name = addAsset(assets, dataUrl, editor.selected.getAttribute('data-name') + '-' + fileName.replace(/\.[^.]+$/, ''));
      writeAssetsOf(editor.model, assets);
      media.querySelectorAll(':scope > track').forEach(old => old.remove());
      const track = document.createElement('track');
      track.setAttribute('kind', 'captions');
      track.setAttribute('srclang', (document.documentElement.getAttribute('lang') || 'en').slice(0, 2).toLowerCase());
      track.setAttribute('label', ui('editor.captionsLabel'));
      track.setAttribute('data-asset', name);
      track.setAttribute('src', dataUrl);
      media.appendChild(track);
    },
    /** Remove captions (one undo step). */
    remove(media) {
      if (!media || editorCanvas.locked() || !media.querySelector(':scope > track')) return;
      this.change(ui('editor.historyCaptionsRemove'), () => media.querySelectorAll(':scope > track').forEach(old => old.remove()));
      showToast(ui('editor.captionsRemoved'));
    },
    /** `work` on the canvas as one undo step named `label`; the slide is drawn again from the file. */
    change(label, work) {
      editor.nextLabel = label;
      try { editorCanvas.change(work, { rerender: true }); } finally { editor.nextLabel = null; }
    },
  };

  /* ---- Edit captions… (Element tab of a video or sound that has captions; Insert menu; round 23A) ----
     A window lists every caption: its start, end and words, one row each. Words and times can be changed, a caption deleted,
     a new one added at the play time of the clip (the window has its own copy of the clip to play; the slide's own clip is not
     touched) and any caption played from its start (it stops at its end). The times are checked when you save: two times like
     01:02.500, the end after the start, some words. The captions are sorted by start time. Save keeps them as the clip's one
     captions file (editorCaptions.setTrack) in one undo step. Esc or Cancel changes nothing. */
  const captionEditor = {
    media: null,     // the video or sound whose captions are edited
    player: null,    // the copy of the clip in the window
    stopAt: null,    // seconds: a caption played from its row pauses the clip here
    first: [],       // the captions when the window opened, [start, end, words] each (to see whether anything changed)
    box: null,       // the content of the window

    /** "01:02.500" for a time in seconds (the hours only when there are some). */
    timeText(seconds) { return mediaCaptions.stamp(Math.max(0, seconds)).replace(/^00:/, ''); },
    /** Seconds for "01:02.500", "1:02", "1:02:03.5" or "62.5"; NaN for anything else. */
    readTime(value) {
      const text = String(value).trim().replace(',', '.');
      let found = /^(\d+(?:\.\d+)?)$/.exec(text);
      if (found) return Number(found[1]);
      found = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(text);
      return found && Number(found[3]) < 60 && Number(found[2]) < 60 ? Number(found[1] || 0) * 3600 + Number(found[2]) * 60 + Number(found[3]) : NaN;
    },
    /** The words of a row as the file keeps them: lines trimmed, none empty, no "-->" (it would start a new cue). */
    cleanWords(value) {
      return String(value).split('\n').map(line => line.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n').replace(/-->/g, '->').slice(0, mediaCaptions.MAX_CHARS);
    },
    rows() { return this.box ? Array.from(this.box.querySelectorAll('.capedit-list > li')) : []; },
    field(row, name) { return row.querySelector('[data-field="' + name + '"]'); },

    /** The window for the captions of `media`. */
    open(media) {
      if (!media || editorCanvas.locked()) return;
      const track = media.querySelector(':scope > track[data-asset]');
      const cues = track ? mediaCaptions.cuesOfTrack(track, editor.modelAssets()) : [];
      if (!cues.length) { showToast(ui('capEdit.none')); return; }
      editorCanvas.finishTyping();
      if (!media.paused) media.pause();
      this.media = media;
      this.stopAt = null;
      this.first = cues.map(cue => [cue.start, cue.end, cue.text]);
      const dialog = editor.openDialog(ui('capEdit.title'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="capedit"><p class="editor-note capedit-intro"></p><div class="capedit-player-box"></div>' +
        '<div class="capedit-bar"><button type="button" data-cap="add"></button><span class="capedit-now"></span></div>' +
        '<ol class="capedit-list"></ol><p class="editor-note capedit-status" role="status" aria-live="polite"></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-cap="save"></button></div></div>';
      const box = this.box = grid.querySelector('.capedit');
      box.querySelector('.capedit-intro').textContent = ui('capEdit.intro');
      box.querySelector('[data-cap="add"]').textContent = ui('capEdit.add');
      box.querySelector('[data-cap="save"]').textContent = ui('capEdit.save');
      const source = media.currentSrc || media.getAttribute('src') || '';
      const holder = box.querySelector('.capedit-player-box');
      if (source) {
        const player = this.player = document.createElement(media.matches('video') ? 'video' : 'audio');
        player.className = 'capedit-player';
        player.controls = true;
        player.preload = 'metadata';
        player.setAttribute('playsinline', '');
        player.setAttribute('aria-label', ui('capEdit.player'));
        player.src = source;
        player.addEventListener('timeupdate', () => this.tick());
        ['seeked', 'loadedmetadata', 'play'].forEach(name => player.addEventListener(name, () => this.showTime()));
        player.addEventListener('loadedmetadata', () => this.checkAll());   // (now the length is known: a caption that starts after the end is flagged)
        ['pause', 'ended'].forEach(name => player.addEventListener(name, () => { this.stopAt = null; this.showTime(); }));
        holder.appendChild(player);
        const overlay = document.createElement('div');   // the caption as viewers will see it over the clip, at the play time
        overlay.className = 'capedit-overlay' + (media.matches('video') ? '' : ' is-audio') + (media.getAttribute('data-caption-place') === 'top' ? ' is-top' : '');
        overlay.setAttribute('aria-hidden', 'true');
        holder.appendChild(overlay);
      } else {
        holder.hidden = true;
        box.querySelector('[data-cap="add"]').disabled = true;
      }
      const list = box.querySelector('.capedit-list');
      cues.forEach(cue => list.appendChild(this.makeRow(cue)));
      this.renumber();
      this.showTime();
      this.checkAll();
      box.addEventListener('click', event => this.onClick(event));
      box.addEventListener('change', event => this.onChange(event));
      box.addEventListener('input', event => this.onInput(event));
      box.addEventListener('keydown', event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); this.save(); } });
      new MutationObserver((records, observer) => { if (dialog.hidden) { observer.disconnect(); this.finish(); } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
    },
    /** The window closed: the copy of the clip stops and goes. */
    finish() {
      if (this.player) { this.player.pause(); this.player.removeAttribute('src'); this.player.load(); }
      this.player = this.box = this.media = null;
      this.stopAt = null;
    },
    /** One row: number, start, end, words, Play and Delete. */
    makeRow(cue) {
      const row = document.createElement('li');
      row.className = 'capedit-row';
      row.innerHTML = '<b class="capedit-number"></b>' +
        '<label class="capedit-time"><span data-t="start"></span><input type="text" inputmode="text" autocomplete="off" spellcheck="false" data-field="start"></label>' +
        '<label class="capedit-time"><span data-t="end"></span><input type="text" inputmode="text" autocomplete="off" spellcheck="false" data-field="end"></label>' +
        '<label class="capedit-words"><span data-t="words"></span><textarea rows="2" maxlength="' + mediaCaptions.MAX_CHARS + '" data-field="text"></textarea></label>' +
        '<div class="capedit-actions"><button type="button" data-cap="play"></button><button type="button" data-cap="delete"></button></div>' +
        '<p class="capedit-error" role="alert" hidden></p><p class="capedit-warn" role="status" hidden></p>';
      row.querySelector('[data-t="start"]').textContent = ui('capEdit.start');
      row.querySelector('[data-t="end"]').textContent = ui('capEdit.end');
      row.querySelector('[data-t="words"]').textContent = ui('capEdit.words');
      row.querySelector('[data-cap="play"]').textContent = ui('capEdit.play');
      row.querySelector('[data-cap="delete"]').textContent = ui('capEdit.delete');
      this.field(row, 'start').value = this.timeText(cue.start);
      this.field(row, 'end').value = this.timeText(cue.end);
      this.field(row, 'text').value = cue.text;
      return row;
    },
    /** The numbers of the rows, the names the screen reader hears and the count line. */
    renumber() {
      const rows = this.rows();
      rows.forEach((row, at) => {
        const number = at + 1;
        row.querySelector('.capedit-number').textContent = number + '.';
        this.field(row, 'start').setAttribute('aria-label', ui('capEdit.rowStart', { number }));
        this.field(row, 'end').setAttribute('aria-label', ui('capEdit.rowEnd', { number }));
        this.field(row, 'text').setAttribute('aria-label', ui('capEdit.rowWords', { number }));
        row.querySelector('[data-cap="play"]').setAttribute('aria-label', ui('capEdit.rowPlay', { number }));
        row.querySelector('[data-cap="delete"]').setAttribute('aria-label', ui('capEdit.rowDelete', { number }));
      });
      this.setStatus(this.countText(), false);
    },
    /** The count line, with how many captions have a warning. */
    countText() {
      const warned = this.box ? this.box.querySelectorAll('.capedit-row.has-warn').length : 0;
      return ui('capEdit.count', { count: this.rows().length }) + (warned ? ' ' + ui('capEdit.warnings', { count: warned }) : '');
    },
    setStatus(words, bad) {
      const line = this.box && this.box.querySelector('.capedit-status');
      if (!line) return;
      line.textContent = words;
      line.classList.toggle('is-bad', !!bad);
    },
    /** The play time of the clip, in the line beside the Add button. */
    showTime() {
      const now = this.box && this.box.querySelector('.capedit-now');
      if (now) now.textContent = this.player ? ui('capEdit.now', { time: this.timeText(this.player.currentTime || 0) }) : '';
      this.showCaption();
    },
    /** The words of the captions in the rows (as they are written now) that are on at the play time, over the clip. */
    showCaption() {
      const over = this.box && this.box.querySelector('.capedit-overlay');
      if (!over) return;
      const time = this.player ? this.player.currentTime || 0 : 0;
      const words = this.rows().map(row => this.read(row)).filter(reading => !reading.error && time >= reading.start && time < reading.end).map(reading => reading.words).join('\n');
      over.replaceChildren(...words.split('\n').filter(Boolean).map(line => { const part = document.createElement('span'); part.textContent = line; return part; }));
      over.classList.toggle('is-shown', !!words);
    },
    /** The length of the clip in seconds (its copy in the window, else the slide's clip), 0 while it is not known. */
    lengthOfClip() {
      const own = this.player && Number.isFinite(this.player.duration) ? this.player.duration : 0;
      return own > 0 ? own : (this.media && Number.isFinite(this.media.duration) && this.media.duration > 0 ? this.media.duration : 0);
    },
    /** While the clip plays: a caption started from its row stops at its end. */
    tick() {
      if (this.player && this.stopAt !== null && this.player.currentTime >= this.stopAt) { this.player.pause(); this.stopAt = null; }
      this.showTime();
    },
    /** What a row says: { start, end, words } in seconds and plain text, and `error` (an interface key) with the `field` to fix. */
    read(row) {
      const startField = this.field(row, 'start'), endField = this.field(row, 'end'), wordsField = this.field(row, 'text');
      const start = this.readTime(startField.value), end = this.readTime(endField.value), words = this.cleanWords(wordsField.value);
      const result = { start: Math.round(start * 1000) / 1000, end: Math.round(end * 1000) / 1000, words, error: '', field: null };
      if (!Number.isFinite(start)) { result.error = 'capEdit.errTime'; result.field = startField; }
      else if (!Number.isFinite(end)) { result.error = 'capEdit.errTime'; result.field = endField; }
      else if (end <= start) { result.error = 'capEdit.errOrder'; result.field = endField; }
      else if (!words) { result.error = 'capEdit.errText'; result.field = wordsField; }
      return result;
    },
    /** Marks a row red with its message (or clears it); returns the row's reading. */
    check(row) {
      const result = this.read(row);
      const length = this.lengthOfClip();
      if (!result.error && length > 0 && result.start >= length) { result.error = 'capEdit.errBeyond'; result.field = this.field(row, 'start'); result.vars = { length: this.timeText(length) }; }   // (nobody would ever see it)
      const message = row.querySelector('.capedit-error');
      row.classList.toggle('is-bad', !!result.error);
      message.hidden = !result.error;
      message.textContent = result.error ? ui(result.error, result.vars) : '';
      const warnings = result.error ? [] : this.warningsOf(row, result);
      const warn = row.querySelector('.capedit-warn');
      warn.replaceChildren(...warnings.map(text => { const line = document.createElement('span'); line.textContent = text; return line; }));
      warn.hidden = !warnings.length;
      row.classList.toggle('has-warn', warnings.length > 0);
      ['start', 'end', 'text'].forEach(name => { const field = this.field(row, name); if (field === result.field) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid'); });
      return result;
    },
    /** What looks wrong but is allowed: the caption starts before an earlier one ends (both show together), or it reads too fast (over 20 characters a second). */
    warningsOf(row, result) {
      const warnings = [], rows = this.rows(), at = rows.indexOf(row);
      const earlier = rows.slice(0, at).map((other, index) => ({ number: index + 1, start: this.readTime(this.field(other, 'start').value), end: this.readTime(this.field(other, 'end').value) }))
        .filter(item => Number.isFinite(item.start) && Number.isFinite(item.end) && item.start < result.end && item.end > result.start + 0.001);
      if (earlier.length) warnings.push(ui('capEdit.warnOverlap', { number: earlier[earlier.length - 1].number }));
      const speed = result.words.replace(/\s+/g, ' ').length / (result.end - result.start);
      if (speed > this.MAX_SPEED) warnings.push(ui('capEdit.warnFast', { speed: Math.round(speed), max: this.MAX_SPEED }));
      return warnings;
    },
    MAX_SPEED: 20,   // characters a second that people can still read
    /** Every row that has no error of its own is checked again (the length of the clip, the neighbours and the warnings change with any edit). */
    checkAll() {
      this.rows().forEach(row => { if (!this.read(row).error) this.check(row); });
      this.setStatus(this.countText(), false);
      this.showCaption();
    },
    onClick(event) {
      const button = event.target.closest('[data-cap]');
      if (!button || !this.box || !this.box.contains(button)) return;
      const row = button.closest('.capedit-row'), what = button.dataset.cap;
      if (what === 'add') this.addAtPlayTime();
      else if (what === 'save') this.save();
      else if (what === 'play' && row) this.playRow(row);
      else if (what === 'delete' && row) this.deleteRow(row);
    },
    /** A time field was changed: it is written the standard way, the row checked, the rows sorted. */
    onChange(event) {
      const input = event.target.closest('.capedit-time input');
      if (!input) return;
      const row = input.closest('.capedit-row'), seconds = this.readTime(input.value);
      if (Number.isFinite(seconds)) input.value = this.timeText(seconds);
      this.check(row);
      this.sortRows();
      this.checkAll();
    },
    /** Typing in a row that was marked: the mark goes as soon as the row is right. */
    onInput(event) {
      const row = event.target.closest('.capedit-row');
      if (row && row.classList.contains('is-bad')) this.check(row);
      else if (row && !this.read(row).error) { this.check(row); this.showCaption(); }   // (the speed and the words over the clip follow the typing)
    },
    /** The rows by start time (only when every start is a time; equal starts keep their order). */
    sortRows() {
      const rows = this.rows(), starts = rows.map(row => this.readTime(this.field(row, 'start').value));
      if (starts.some(value => !Number.isFinite(value))) return;
      const order = rows.map((row, at) => ({ row, start: starts[at], at })).sort((a, b) => a.start - b.start || a.at - b.at);
      if (order.every((item, at) => item.row === rows[at])) return;
      const focused = document.activeElement, list = rows[0].parentElement;
      order.forEach(item => list.appendChild(item.row));
      if (focused && focused.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
      this.renumber();
    },
    /** A new caption at the play time of the clip: two seconds long (shorter where the next caption starts), its words to be typed. */
    addAtPlayTime() {
      if (!this.box) return;
      const start = Math.round((this.player ? this.player.currentTime || 0 : 0) * 1000) / 1000;
      const duration = this.player && Number.isFinite(this.player.duration) ? this.player.duration : Infinity;
      const rows = this.rows(), starts = rows.map(row => this.readTime(this.field(row, 'start').value));
      let end = start + 2;
      const next = starts.filter(value => Number.isFinite(value) && value > start + 0.2).sort((a, b) => a - b)[0];
      if (next !== undefined) end = Math.min(end, next);
      if (end > duration && duration > start) end = duration;
      if (end <= start) end = start + 1;
      const row = this.makeRow({ start, end: Math.round(end * 1000) / 1000, text: '' });
      const after = starts.findIndex(value => Number.isFinite(value) && value > start);
      const list = this.box.querySelector('.capedit-list');
      list.insertBefore(row, after >= 0 ? rows[after] : null);
      this.renumber();
      row.scrollIntoView({ block: 'nearest' });
      this.field(row, 'text').focus();
    },
    /** Plays the clip from the start of a caption to its end. */
    playRow(row) {
      if (!this.player) { showToast(ui('capEdit.noPlayer')); return; }
      const result = this.check(row);
      const start = this.readTime(this.field(row, 'start').value), end = this.readTime(this.field(row, 'end').value);
      if (!Number.isFinite(start)) { if (result.field) result.field.focus(); return; }
      this.stopAt = Number.isFinite(end) && end > start ? end : start + 3;
      this.player.currentTime = start;
      const started = this.player.play();
      if (started && started.catch) started.catch(() => { this.stopAt = null; showToast(ui('capEdit.noPlayer')); });
    },
    /** Takes a caption out of the list (it stays in the file until Save). */
    deleteRow(row) {
      const rows = this.rows(), at = rows.indexOf(row), neighbour = rows[at + 1] || rows[at - 1];
      row.remove();
      this.renumber();
      this.checkAll();
      const target = neighbour ? neighbour.querySelector('[data-cap="delete"]') : this.box.querySelector('[data-cap="add"]');
      if (target && !target.disabled) target.focus(); else this.box.querySelector('[data-cap="save"]').focus();
    },
    /** Save: every row checked (the first wrong one is shown), then the captions are kept as one undo step. */
    save() {
      if (!this.box || !this.media) return;
      const readings = this.rows().map(row => this.check(row));
      const wrong = readings.filter(reading => reading.error);
      if (wrong.length) { this.setStatus(ui('capEdit.fixFirst', { count: wrong.length }), true); wrong[0].field.focus(); return; }
      if (!readings.length) { this.setStatus(ui('capEdit.empty'), true); return; }
      const cues = readings.map(reading => ({ start: reading.start, end: reading.end, text: reading.words })).sort((a, b) => a.start - b.start);
      const same = cues.length === this.first.length && cues.every((cue, at) => Math.round(cue.start * 1000) === Math.round(this.first[at][0] * 1000) &&
        Math.round(cue.end * 1000) === Math.round(this.first[at][1] * 1000) && cue.text === this.first[at][2]);
      const media = this.media;
      if (same) { editor.closeDialog(); showToast(ui('capEdit.nothing')); return; }
      editor.whenModelFree().then(free => {
        if (!free) { showToast(ui('editor.captionsBusy')); return; }
        if (!media.isConnected) return;
        editor.closeDialog();
        editorCaptions.change(ui('editor.historyCaptionsEdit'), () => editorCaptions.setTrack(media, 'captions', cues));
        showToast(ui('capEdit.saved', { count: cues.length }));
      });
    },
  };

  /* ---- Languages of the slides (Round 25A; the page's side is deckLanguages, section 4b) ----
     The editor's model always holds every language in its stored form: the text as written, and each translation on its
     element as data-tr-<code>. The language switcher in the top bar picks what the canvas, the slide list, the Slide tab's
     title and notes, the reading version and the pictures show. On the canvas (showOnCanvas) each text that can be translated
     keeps its original in data-tr-orig and shows its translation; a text without one shows the original, greyed. Typing
     changes only the language shown: cleanCopy (restoreFromCanvas) turns what was typed into data-tr-<code> again and puts
     the original back, so writeBack and the undo steps only ever see the stored form. Translations… is the table of all
     texts (original | translation) with progress, CSV / XLIFF export and import (one undo step) and Copy original. */
  const editorLanguages = {
    chosen: null,     // the language shown on the canvas: '' (the original) or a code; null until it is first needed
    box: null,        // the content of the Translations window while it is open
    target: '',       // the language the window works on
    onlyMissing: false,
    rowList: [],      // the rows of the window as they are now: { scene, element, kind, id }
    signature: '',    // what the rows were made from (a redraw is needed when it changes)
    TAG_TEST: /<[a-z!/]/i,
    INLINE_TAG_TEST: /<\/?(?:b|i|em|strong|span|a|br|u|s|sup|sub|mark|code|small)\b[^>]*>/i,   // (a real formatting tag: "x<y" is only words)
    // not texts to translate: drawings, code, the parts a script makes, the counted numbers, the QR codes
    // (a [hidden] text, like the click-step texts of the mindset slide, is a text: it is translated too)
    SKIP: 'svg, style, script, template, [data-no-edit], .count-up, [data-edit-attr], .break-timer time, .qr-code, [data-fx-runtime], .slide-footer, [data-editor-wrap]',

    /* ---- The model's languages ---- */
    /** The language of the slides as written. */
    originalCode() { return (editor.model.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase(); },
    originalName() { return LANGUAGE_NAMES[this.originalCode()] || this.originalCode(); },
    /** The languages of the deck besides the original: [{ code, name }]. */
    list() { return deckLanguages.parse(editor.model.getElementById('deck')).filter(entry => entry.code !== this.originalCode()); },
    nameOf(code) { const entry = this.list().find(item => item.code === code); return entry ? entry.name : code ? (LANGUAGE_NAMES[code] || code) : this.originalName(); },
    /** Writes the list into the model (not an undo step by itself: the caller makes one). */
    writeList(list) {
      const deckElement = editor.model.getElementById('deck');
      if (list.length) deckElement.setAttribute('data-languages', JSON.stringify(list)); else deckElement.removeAttribute('data-languages');
    },
    /** The language shown on the canvas: '' (the original) or a code of the deck. */
    code() {
      if (this.chosen === null) this.chosen = deckLanguages.code || '';
      return this.chosen;
    },
    isOpen() { return !!this.box && !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && this.box.isConnected; },

    /* ---- What can be translated ---- */
    /** True for an element with words of its own and only formatting inside (the texts you can type in). */
    isTextUnit(element) {
      const own = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.nodeValue).join('');
      // (a heading made of formatted parts, like the letters of "IDEA", is one text: its words are in its parts)
      if (!/\p{L}/u.test(own) && !(/^H[1-6]$/.test(element.tagName) && element.children.length && /\p{L}/u.test(element.textContent))) return false;
      return Array.from(element.children).every(child => INLINE_TAGS.has(child.tagName) && !child.matches('.count-up, [data-edit-attr], [data-no-edit]'));
    },
    /** Slides brought in from another file: each language they hold translations in joins this deck's list (with the name the other file gave it). */
    bringAlong(scenes, foreignDocument) {
      const used = new Set();
      scenes.forEach(scene => [scene].concat(Array.from(scene.querySelectorAll('*'))).forEach(node => Array.from(node.attributes).forEach(attribute => {
        const found = /^data-tr-(.+)$/.exec(attribute.name);
        if (found && found[1] !== 'orig' && deckLanguages.PATTERN.test(found[1])) used.add(found[1]);
      })));
      const list = this.list(), theirs = deckLanguages.parse(foreignDocument && foreignDocument.getElementById('deck'));
      let added = false;
      used.forEach(code => {
        if (code === this.originalCode() || list.some(entry => entry.code === code)) return;
        const entry = theirs.find(item => item.code === code);
        list.push({ code, name: entry ? entry.name : LANGUAGE_NAMES[code] || code });
        added = true;
      });
      if (added) this.writeList(list);
    },
    /** Change layout…: the translations of a text go with its words to the element that now holds them. */
    carry(from, to) {
      if (!from || !to) return;
      Array.from(from.attributes).forEach(attribute => { if (/^data-tr-(?!orig$)/.test(attribute.name)) to.setAttribute(attribute.name, attribute.value); });
    },
    /** True when an element has a translation in any language (it stays in the list even if its words changed). */
    hasTranslations(element) { return Array.from(element.attributes).some(attribute => /^data-tr-(?!orig$)/.test(attribute.name) && attribute.value); },
    /** The translatable parts of a slide in document order: [{ element, kind: 'title' | 'text' | 'alt' | 'notes', label }]. */
    unitsOf(scene) {
      const units = [];
      if ((scene.getAttribute('data-title') || '').trim() || this.hasTranslations(scene)) units.push({ element: scene, kind: 'title', label: 'title' });
      const visit = element => {
        if (element.matches('.chart')) {   // (a chart is drawn from its rows: only its caption is a text)
          const caption = element.querySelector(':scope > figcaption');
          if (caption) visit(caption);
          return;
        }
        if (element.matches(this.SKIP)) return;
        if (element.matches('aside.speaker-notes')) {
          if (/\p{L}/u.test(element.textContent) || this.hasTranslations(element)) units.push({ element, kind: 'notes', label: 'notes' });
          return;
        }
        if (element.tagName === 'IMG') {
          if ((element.getAttribute('alt') || '').trim() || this.hasTranslations(element)) units.push({ element, kind: 'alt', label: 'alt' });
          return;
        }
        if (this.isTextUnit(element) || (this.hasTranslations(element) && !element.children.length)) {
          const tag = element.tagName;
          units.push({ element, kind: 'text', label: /^H[1-6]$/.test(tag) ? 'heading' : tag === 'LI' ? 'point' : tag === 'BUTTON' || tag === 'A' ? 'button' : tag === 'FIGCAPTION' ? 'caption' : tag === 'TD' || tag === 'TH' ? 'cell' : 'text' });
          return;
        }
        Array.from(element.children).forEach(visit);
      };
      Array.from(scene.children).forEach(visit);
      return units;
    },
    /** Every part of every slide as rows, in slide order: { scene, element, kind, label, id } (id: "slide-name#number"). */
    rows() {
      const rows = [];
      editor.modelScenes().forEach(scene => this.unitsOf(scene).forEach((unit, at) => rows.push(Object.assign({ scene, id: scene.getAttribute('data-name') + '#' + (at + 1) }, unit))));
      return rows;
    },
    /** How many parts have a translation in `code`: { done, total }. */
    progress(code, rows) {
      const all = rows || this.rows();
      return { done: all.filter(row => deckLanguages.translationOf(row.element, code) !== null).length, total: all.length };
    },

    /* ---- Words as the table and the files show them ---- */
    /** The words of a part for a person: plain text when it has no formatting, HTML when it has, a line per note for notes. */
    toText(kind, html) {
      if (kind === 'notes') return this.noteLines(html).join('\n');
      if (kind !== 'text') return html;
      if (this.TAG_TEST.test(html)) return html;
      const box = document.createElement('textarea');
      box.innerHTML = html;
      return box.value;
    },
    /** What is stored for the words a person wrote (the other way round). */
    fromText(kind, text) {
      const value = String(text).replace(/\r\n?/g, '\n');
      if (kind === 'title' || kind === 'alt') return value.replace(/\s+/g, ' ').trim();
      if (kind === 'notes') return this.notesHtml(value);
      const line = value.replace(/\s*\n\s*/g, ' ').trim();
      return this.INLINE_TAG_TEST.test(line) ? this.cleanHtml(line) : escapeHtml(line);
    },
    /** HTML a translation may hold (it comes from a file or a field): formatting and links to http(s), mailto and slides (#name).
        No scripts, frames, pictures, videos, forms, outside files, event attributes or style with url(). */
    cleanHtml(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      box.content.querySelectorAll('script, style, noscript, iframe, frame, frameset, object, embed, applet, link, meta, base, form, input, button, textarea, select, svg, math, img, picture, video, audio, source, track, canvas, template').forEach(element => element.remove());
      box.content.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.replace(/[\u0000-\u0020\u007f-\u009f\u00ad\u200b-\u200f\u2028\u2029\ufeff]/g, '');   // (the parser decoded &#9; and the like: what is left is what the browser reads)
        const unsafe = /^on/.test(name) || /^(src|srcset|poster|background|action|formaction|data|ping|srcdoc|xlink:href)$/.test(name)
          || (name === 'href' && !/^(https?:|mailto:|#)/i.test(value))
          || (name === 'style' && /url\(|expression|@import|javascript:|\\|\/\*/i.test(value));
        if (unsafe) element.removeAttribute(attribute.name);
      }));
      return box.innerHTML;
    },
    /** The lines of speaker notes written as HTML: "text", or "2: text" for a line that comes on click 2. */
    noteLines(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      const lines = Array.from(box.content.querySelectorAll('p, li'));
      if (!lines.length) return box.content.textContent.trim() ? [box.content.textContent.trim()] : [];
      return lines.map(line => (line.hasAttribute('data-note-step') ? line.getAttribute('data-note-step') + ': ' : '') + line.textContent.trim());
    },
    /** Speaker notes as HTML from lines of text (the other way round). */
    notesHtml(text) {
      return String(text).split('\n').map(line => line.trim()).filter(Boolean).map(line => {
        const step = line.match(/^(\d+):\s*(.*)$/);
        return '<p' + (step ? ' data-note-step="' + step[1] + '"' : '') + '>' + escapeHtml(step ? step[2] : line) + '</p>';
      }).join('');
    },
    /** True when two texts are the same words (spaces, line breaks and HTML escaping do not count). */
    sameWords(a, b) { return String(a).replace(/\s+/g, ' ').trim() === String(b).replace(/\s+/g, ' ').trim(); },
    /** True when two pieces of HTML are the same once the browser has written them the same way. */
    sameHtml(a, b) {
      if (a === b) return true;
      const box = document.createElement('template');
      const normal = html => { box.innerHTML = html; return box.innerHTML; };
      return normal(a) === normal(b);
    },
    /** True when two pieces of HTML read the same: non-breaking and normal spaces, runs of spaces and spaces between tags do not count
        (cleanCopy writes normal spaces where a text had &nbsp;). */
    sameShown(a, b) {
      const box = document.createElement('template');
      const normal = html => { box.innerHTML = html; return box.innerHTML.replace(/&nbsp;|\u00a0/g, ' ').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim(); };
      return normal(a) === normal(b);
    },
    /** Writes (or, for no words, removes) a translation on a model element. True when it changed. */
    store(element, code, value) {
      const attribute = 'data-tr-' + code, before = element.getAttribute(attribute);
      if (!value) { if (before === null) return false; element.removeAttribute(attribute); return true; }
      if (before === value) return false;
      element.setAttribute(attribute, value);
      return true;
    },

    /* ---- The canvas, the small pictures and the copies ---- */
    /** The canvas copy of a slide shows the language chosen: each part keeps its original in data-tr-orig (canvas only). */
    showOnCanvas(scene) {
      const code = this.code();
      if (!code) return;
      this.unitsOf(scene).forEach(({ element, kind }) => {
        if (kind === 'title') return;   // (the slide's title is in the Slide tab, not on the canvas)
        element.setAttribute('data-tr-orig', deckLanguages.readUnit(element));
        const translation = deckLanguages.translationOf(element, code);
        if (translation !== null) deckLanguages.writeUnit(element, translation);
        else element.classList.add('is-untranslated');
        // each part says its own language for a screen reader (the translation: its language, the greyed original: the original's); canvas only
        if (!element.hasAttribute('lang')) { element.setAttribute('lang', translation !== null ? code : this.originalCode()); element.setAttribute('data-tr-marked', ''); }
      });
    },
    /** cleanCopy: what was typed in the language shown becomes data-tr-<code>; the words as written come back. */
    restoreFromCanvas(copy) {
      const code = this.code();
      const within = selector => (copy.matches && copy.matches(selector) ? [copy] : []).concat(Array.from(copy.querySelectorAll(selector)));   // (a copied element itself too)
      within('.is-untranslated').forEach(element => { element.classList.remove('is-untranslated'); if (!element.getAttribute('class')) element.removeAttribute('class'); });
      within('[data-tr-orig]').forEach(element => {
        const original = element.getAttribute('data-tr-orig');
        element.removeAttribute('data-tr-orig');
        if (element.hasAttribute('data-tr-marked')) { element.removeAttribute('data-tr-marked'); element.removeAttribute('lang'); }   // (the canvas-only language mark)
        if (!code) return;
        const shown = deckLanguages.readUnit(element), before = deckLanguages.translationOf(element, code);
        const asBefore = element.tagName === 'IMG' ? shown.replace(/[\s\u00a0]+/g, ' ').trim() === (before !== null ? before : original).replace(/[\s\u00a0]+/g, ' ').trim() : this.sameShown(shown, before !== null ? before : original);
        if (!asBefore) {
          const words = element.tagName === 'IMG' ? shown.trim() : this.textOnly(shown) ? shown.trim() : '';
          if (words) element.setAttribute('data-tr-' + code, words); else element.removeAttribute('data-tr-' + code);
        }
        deckLanguages.writeUnit(element, original);
      });
    },
    /** True when the HTML has any words (a text emptied on the canvas has none: its translation goes). */
    textOnly(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      return box.content.textContent.trim().length > 0 || !!box.content.querySelector('img');
    },
    /** A small picture or a copy (pictures, reading version, PDF) of a model slide: the language shown (no marks). */
    showInCopy(copy) {
      const code = this.code();
      if (code) deckLanguages.showIn(copy, code);
    },
    /** A model slide with the language shown written into it (a copy, for the reading version); the slide itself when it is the original. */
    bakedScene(scene) {
      const code = this.code();
      if (!code) return scene;
      const copy = scene.cloneNode(true);
      deckLanguages.showIn(copy, code, true);   // (each translated part keeps its language mark for the reading version, round 26B)
      return copy;
    },
    /** A copy of the document with one language written into its slides and every other language (and the list) taken out. */
    bake(copy, code) {
      const original = (copy.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase();
      const shown = !!code && code !== original;
      if (shown) {   // a text with no translation stays in the original language: it says so (lang), so a screen reader does not read it in the new language (round 31B)
        copy.getElementById('stage').querySelectorAll('section.scene').forEach(scene => this.unitsOf(scene).forEach(({ element, kind }) => {
          if (kind !== 'title' && !element.hasAttribute('lang') && deckLanguages.translationOf(element, code) === null) element.setAttribute('lang', original);
        }));
        deckLanguages.showIn(copy.getElementById('stage'), code);
      }
      const strip = root => root.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => { if (/^data-tr-/.test(attribute.name)) element.removeAttribute(attribute.name); }));
      strip(copy);
      // the layouts of + Slide (<template>) and the masters of the reusable blocks (JSON) carry translations too: written in, then taken out
      copy.querySelectorAll('template').forEach(template => { if (shown) deckLanguages.showIn(template.content, code); strip(template.content); });
      const blocksNode = copy.getElementById('deckBlocks'), blocks = blocksNode && parseJsonOr(blocksNode.textContent, null);
      if (blocks && Array.isArray(blocks.blocks) && blocks.blocks.some(entry => entry && typeof entry.html === 'string' && entry.html.includes('data-tr-'))) {
        blocks.blocks.forEach(entry => {
          if (!entry || typeof entry.html !== 'string' || !entry.html.includes('data-tr-')) return;
          const holder = document.createElement('template');
          holder.innerHTML = entry.html;
          if (shown) deckLanguages.showIn(holder.content, code);
          holder.content.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => { if (/^data-tr-/.test(attribute.name)) element.removeAttribute(attribute.name); }));
          entry.html = holder.innerHTML;
        });
        blocksNode.textContent = '\n{"blocks": [\n' + blocks.blocks.map(entry => '  ' + dataJson(entry)).join(',\n') + '\n]}\n';
      }
      const tablesNode = copy.getElementById('deckTables');
      if (tablesNode && tablesNode.textContent.includes('data-tr-')) tablesNode.textContent = tablesNode.textContent.replace(/\s?data-tr-[a-z0-9-]+=\\"(?:[^"\\]|\\[^"])*\\"/gi, '');
      copy.getElementById('deck').removeAttribute('data-languages');
      copy.documentElement.setAttribute('lang', code || original);
    },

    /* ---- The slide's title and notes (Slide tab), in the language shown ---- */
    titleOf(scene) {
      const code = this.code(), translation = code ? deckLanguages.translationOf(scene, code) : null;
      return translation !== null ? translation : (scene.getAttribute('data-title') || '');
    },
    /** The Slide tab's title field: the original, or the translation in another language. */
    writeTitle(scene, value) {
      const code = this.code();
      if (!code) { scene.setAttribute('data-title', value); return; }
      this.store(scene, code, String(value).trim());
    },
    /** The lines of the speaker notes of a slide in the language shown. A canvas slide already shows it. */
    notesTextOf(notes) {
      const code = this.code();
      const translation = code && !notes.hasAttribute('data-tr-orig') ? deckLanguages.translationOf(notes, code) : null;
      return translation !== null ? this.noteLines(translation) : null;
    },
    /** The notes typed in the Slide tab, for a model slide in another language: kept as its translation. True when it was handled. */
    writeNotes(scene, text) {
      const code = this.code();
      if (!code || scene.ownerDocument !== editor.model) return false;
      let notes = scene.querySelector(':scope > .speaker-notes');
      const html = this.notesHtml(text);
      if (!notes) {
        if (!html) return true;
        notes = editor.model.createElement('aside');
        notes.className = 'speaker-notes';
        scene.append(editor.model.createTextNode('  '), notes, editor.model.createTextNode('\n    '));
      }
      this.store(notes, code, html);
      return true;
    },

    /* ---- The switcher in the top bar ---- */
    /** The switcher lists the languages; the note over the canvas names the language being edited. */
    renderBar() {
      const bar = editor.element && editor.element.querySelector('.editor-lang-select');
      if (!bar) return;
      const list = this.list();
      if (this.code() && !list.some(entry => entry.code === this.code())) this.chosen = '';   // (an undo took the language away)
      if (this.target && !list.some(entry => entry.code === this.target)) this.target = '';
      if (!bar.dataset.ready) {
        bar.dataset.ready = '1';
        bar.addEventListener('change', () => {
          const value = bar.value;
          bar.value = this.code();
          if (value === '@translations') this.openWindow();
          else if (value === '@add') this.openWindow(true);
          else this.use(value);
        });
      }
      bar.replaceChildren(new Option(ui('editor.langOriginal', { name: this.originalName() }), ''), ...list.map(entry => new Option(entry.name, entry.code)),
        new Option(ui('editor.langTranslations'), '@translations'), new Option(ui('editor.langAdd'), '@add'));
      bar.value = this.code();
      const canvas = editor.element.querySelector('.editor-canvas');
      let note = canvas.querySelector('.editor-lang-note');
      if (!note) { note = document.createElement('p'); note.className = 'editor-lang-note'; note.setAttribute('role', 'status'); canvas.appendChild(note); }
      note.hidden = !this.code();
      note.textContent = this.code() ? ui('editor.langNote', { name: this.nameOf(this.code()) }) : '';
      if (this.isOpen()) this.refresh();
    },
    /** Shows a language ('' the original) on the canvas, the slide list and the Slide tab. Not an undo step, not a change. */
    use(code) {
      const wanted = code && this.list().some(entry => entry.code === code) ? code : '';
      if (wanted === this.code()) return;
      editorCanvas.finishTyping();
      this.chosen = wanted;
      editor.listPictures = null;   // (the small pictures of the slide list show the new language)
      editor.renderAll();
    },
    /** Show the next language, and the original after the last one (a command). */
    next() {
      const codes = [''].concat(this.list().map(entry => entry.code));
      if (codes.length < 2) { this.openWindow(true); return; }
      this.use(codes[(codes.indexOf(this.code()) + 1) % codes.length]);
    },

    /* ---- Languages: add and remove ---- */
    addLanguage(codeText, nameText) {
      const code = String(codeText).trim().toLowerCase().replace(/_/g, '-');
      if (!deckLanguages.PATTERN.test(code)) { showToast(ui('editor.langBadCode')); return false; }
      if (code === this.originalCode() || this.list().some(entry => entry.code === code)) { showToast(ui('editor.langExists')); return false; }
      const name = String(nameText || '').replace(/\s+/g, ' ').trim().slice(0, 40) || LANGUAGE_NAMES[code] || code;
      editorCanvas.finishTyping();
      this.chosen = code;   // (the new language is on the canvas, every text greyed, ready to type over)
      this.target = code;
      editor.listPictures = null;
      editor.nextLabel = ui('editor.historyLangAdd', { name });
      try { editor.edit(() => this.writeList(this.list().concat([{ code, name }]))); } finally { editor.nextLabel = null; }
      showToast(ui('editor.langAdded', { name }));
      return true;
    },
    removeLanguage(code) {
      const entry = this.list().find(item => item.code === code);
      if (!entry || !askToConfirm(ui('editor.transRemoveAsk', { name: entry.name }))) return;
      editorCanvas.finishTyping();
      if (this.code() === code) this.chosen = '';
      editor.listPictures = null;
      editor.nextLabel = ui('editor.historyLangRemove', { name: entry.name });
      try {
        editor.edit(() => {
          this.writeList(this.list().filter(item => item.code !== code));
          editor.model.querySelectorAll('[data-tr-' + code + ']').forEach(element => { element.removeAttribute('data-tr-' + code); editor.changedNodes.add(element.closest('section.scene') || element); });
        });
      } finally { editor.nextLabel = null; }
    },

    /* ---- Check my slides ---- */
    /** One quiet finding for the check: the languages with texts not translated yet. */
    findings() {
      const list = this.list();
      if (!list.length) return [];
      const rows = this.rows(), parts = [];
      let missing = 0;
      list.forEach(entry => {
        const progress = this.progress(entry.code, rows);
        if (progress.done >= progress.total) return;
        missing += progress.total - progress.done;
        const slides = Array.from(new Set(rows.filter(row => deckLanguages.translationOf(row.element, entry.code) === null).map(row => (row.scene.getAttribute('data-title') || '').trim() || row.scene.getAttribute('data-name'))));
        parts.push(ui('editor.checkTranslationLine', { name: entry.name, count: progress.total - progress.done, total: progress.total, slides: slides.slice(0, 3).join(', ') + (slides.length > 3 ? ', …' : '') }));
      });
      return missing ? [[null, null, ui('editor.checkTranslations', { list: parts.join('; ') }), [], 'translation', missing]] : [];
    },

    /* ---- The Translations window ---- */
    /** Opens the window (adding: with the new language's fields open). */
    openWindow(adding) {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.transTitle'), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="trans"><p class="editor-note trans-intro"></p>' +
        '<div class="trans-bar"><label class="trans-pick"><span data-t="language"></span><select class="trans-lang"></select></label>' +
          '<button type="button" data-trans="add"></button><button type="button" data-trans="remove"></button>' +
          '<label class="editor-check trans-only"><input type="checkbox" data-trans="missing"><span data-t="only"></span></label></div>' +
        '<div class="trans-add" hidden><label class="trans-pick"><span data-t="code"></span><input type="text" class="trans-code" list="transLanguageCodes" maxlength="12" autocomplete="off" spellcheck="false"></label>' +
          '<label class="trans-pick"><span data-t="name"></span><input type="text" class="trans-name" maxlength="40" autocomplete="off"></label>' +
          '<button type="button" class="is-primary" data-trans="add-ok"></button><button type="button" data-trans="add-cancel"></button>' +
          '<datalist id="transLanguageCodes"></datalist></div>' +
        '<ul class="trans-progress"></ul>' +
        '<div class="trans-head" aria-hidden="true"><span></span><b data-t="original"></b><b data-t="translation"></b><span></span></div>' +
        '<div class="trans-table"></div>' +
        '<div class="editor-buttons trans-buttons"><button type="button" data-trans="copy-empty"></button><button type="button" data-trans="csv"></button>' +
          '<button type="button" data-trans="xliff"></button><button type="button" data-trans="import"></button></div>' +
        '<p class="editor-note trans-status" role="status" aria-live="polite"></p></div>';
      const box = this.box = grid.querySelector('.trans');
      const say = (name, key) => box.querySelectorAll('[data-t="' + name + '"]').forEach(element => { element.textContent = ui(key); });
      box.querySelector('.trans-intro').textContent = ui('editor.transIntro');
      say('language', 'editor.transLanguage'); say('only', 'editor.transOnlyMissing'); say('code', 'editor.transAddCode'); say('name', 'editor.transAddName');
      say('original', 'editor.transOriginal'); say('translation', 'editor.transTranslation');
      [['add', 'editor.transAddBtn'], ['remove', 'editor.transRemove'], ['add-ok', 'editor.transAddOk'], ['add-cancel', 'editor.cancel'], ['copy-empty', 'editor.transCopyEmpty'], ['csv', 'editor.transExportCsv'],
        ['xliff', 'editor.transExportXliff'], ['import', 'editor.transImport']].forEach(([name, key]) => { box.querySelector('[data-trans="' + name + '"]').textContent = ui(key); });
      const codes = box.querySelector('#transLanguageCodes');
      Object.keys(LANGUAGE_NAMES).forEach(code => codes.appendChild(new Option(LANGUAGE_NAMES[code], code)));
      box.querySelector('.trans-code').addEventListener('input', event => {   // (a known code fills in its name)
        const known = LANGUAGE_NAMES[event.target.value.trim().toLowerCase()], name = box.querySelector('.trans-name');
        if (known && (!name.value || name.dataset.auto === '1')) { name.value = known; name.dataset.auto = '1'; }
      });
      box.querySelector('.trans-name').addEventListener('input', event => { event.target.dataset.auto = '0'; });
      box.addEventListener('click', event => this.onClick(event));
      box.addEventListener('change', event => this.onChange(event));
      box.addEventListener('keydown', event => {
        if (event.key === 'Enter' && event.target.matches('.trans-code, .trans-name')) { event.preventDefault(); this.onClick({ target: box.querySelector('[data-trans="add-ok"]') }); }
      });
      new MutationObserver((records, observer) => { if (dialog.hidden) { observer.disconnect(); this.box = null; } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      this.target = this.code() || this.target || '';
      this.signature = '';
      this.render();
      if (adding || !this.list().length) { box.querySelector('.trans-add').hidden = false; box.querySelector('.trans-code').focus(); }
    },
    /** Draws the window: the language list, the progress and the table. */
    render() {
      const box = this.box;
      if (!box) return;
      const list = this.list();
      if (!list.some(entry => entry.code === this.target)) this.target = list.length ? list[0].code : '';
      const select = box.querySelector('.trans-lang');
      select.replaceChildren(...list.map(entry => new Option(entry.name + ' (' + entry.code + ')', entry.code)));
      select.value = this.target;
      select.disabled = !list.length;
      ['remove', 'csv', 'xliff', 'import', 'copy-empty'].forEach(name => { box.querySelector('[data-trans="' + name + '"]').disabled = !this.target; });
      const rows = this.rowList = this.rows();
      this.signature = this.signatureOf(rows, list);
      const table = box.querySelector('.trans-table');
      table.replaceChildren();
      if (!this.target) {
        const none = document.createElement('p');
        none.className = 'editor-note';
        none.textContent = ui('editor.transNone');
        table.appendChild(none);
        this.renderProgress(rows);
        this.say('');
        return;
      }
      let slide = null, section = null;
      rows.forEach((row, index) => {
        if (row.scene !== slide) {
          slide = row.scene;
          section = document.createElement('section');
          section.className = 'trans-slide';
          const heading = document.createElement('h4');
          heading.textContent = (editor.modelScenes().indexOf(slide) + 1) + '. ' + ((slide.getAttribute('data-title') || '').trim() || slide.getAttribute('data-name'));
          section.appendChild(heading);
          table.appendChild(section);
        }
        const line = document.createElement('div');
        line.className = 'trans-row';
        line.dataset.row = String(index);
        line.innerHTML = '<span class="trans-kind"></span><div class="trans-original"></div><textarea rows="2" spellcheck="true"></textarea><button type="button" data-trans="copy"></button>';
        line.querySelector('.trans-kind').textContent = ui('editor.transKind_' + row.label);
        line.querySelector('[data-trans="copy"]').textContent = ui('editor.transCopy');
        line.querySelector('[data-trans="copy"]').title = ui('editor.transCopyTip');
        line.querySelector('textarea').setAttribute('aria-label', ui('editor.transRowLabel', { number: index + 1 }));
        section.appendChild(line);
        this.fillRow(line, row);
      });
      this.renderProgress(rows);
      this.filterRows();
    },
    /** A short text of what the rows are made from: a change of it needs a new table. */
    signatureOf(rows, list) { return rows.map(row => row.id + '|' + row.kind).join('\n') + '#' + (list || this.list()).map(entry => entry.code).join(',') + '#' + this.target; },
    /** One row shows the original and the translation as they are in the model (not the box that has the keyboard). */
    fillRow(line, row) {
      line.querySelector('.trans-original').textContent = this.toText(row.kind, deckLanguages.readUnit(row.element));
      const field = line.querySelector('textarea'), translation = deckLanguages.translationOf(row.element, this.target);
      const text = translation === null ? '' : this.toText(row.kind, translation);
      if (field !== document.activeElement || field.dataset.shown !== field.value) { if (field.value !== text) field.value = text; }
      field.dataset.shown = field.value;
      line.classList.toggle('is-missing', translation === null);
    },
    /** After a change made elsewhere (undo, a typed text, an import): the numbers and the texts that changed. */
    refresh() {
      if (!this.isOpen()) return;
      const rows = this.rows();
      if (this.signatureOf(rows) !== this.signature) { this.render(); return; }
      this.rowList = rows;
      this.box.querySelectorAll('.trans-row').forEach(line => this.fillRow(line, rows[Number(line.dataset.row)]));
      this.renderProgress(rows);
      this.filterRows();
    },
    /** Only texts not translated yet (the box ticked): the other rows and the slides without a row are hidden. */
    filterRows() {
      const box = this.box;
      box.querySelectorAll('.trans-row').forEach(line => { line.hidden = this.onlyMissing && !line.classList.contains('is-missing'); });
      box.querySelectorAll('.trans-slide').forEach(section => { section.hidden = !section.querySelector('.trans-row:not([hidden])'); });
      this.say(ui('editor.transShown', { count: box.querySelectorAll('.trans-row:not([hidden])').length }));
    },
    /** The progress of each language: its name, a bar and "42 of 60 texts (70%)". */
    renderProgress(rows) {
      const list = this.box.querySelector('.trans-progress');
      list.replaceChildren();
      this.list().forEach(entry => {
        const { done, total } = this.progress(entry.code, rows), percent = total ? Math.round(100 * done / total) : 100;
        const item = document.createElement('li');
        item.classList.toggle('is-current', entry.code === this.target);
        item.innerHTML = '<b></b><meter min="0" max="100"></meter><span></span>';
        item.querySelector('b').textContent = entry.name;
        const meter = item.querySelector('meter');
        meter.value = percent;
        meter.setAttribute('aria-label', entry.name);
        item.querySelector('span').textContent = ui('editor.transProgress', { done, total, percent });
        list.appendChild(item);
      });
    },
    say(words) { const line = this.box && this.box.querySelector('.trans-status'); if (line) line.textContent = words; },
    onClick(event) {
      const button = event.target.closest && event.target.closest('[data-trans]');
      if (!button || button.type === 'checkbox') return;
      const box = this.box, name = button.dataset.trans;
      if (name === 'add') { box.querySelector('.trans-add').hidden = false; box.querySelector('.trans-code').focus(); }
      else if (name === 'add-cancel') box.querySelector('.trans-add').hidden = true;
      else if (name === 'add-ok') {
        if (this.addLanguage(box.querySelector('.trans-code').value, box.querySelector('.trans-name').value)) {
          box.querySelector('.trans-code').value = box.querySelector('.trans-name').value = '';
          box.querySelector('.trans-add').hidden = true;
        }
      }
      else if (name === 'remove') this.removeLanguage(this.target);
      else if (name === 'copy') { const row = this.rowList[Number(button.closest('.trans-row').dataset.row)]; if (row) this.commit(row, this.toText(row.kind, deckLanguages.readUnit(row.element)), true); }
      else if (name === 'copy-empty') this.copyEmpty();
      else if (name === 'csv') this.exportFile('csv');
      else if (name === 'xliff') this.exportFile('xliff');
      else if (name === 'import') editorCanvas.pickFile('.csv,.xlf,.xliff,.txt,text/csv,application/xml,text/xml', file => file.text().then(text => this.importText(text, file.name)).catch(() => showToast(ui('editor.transImportBad'))));
    },
    onChange(event) {
      const target = event.target;
      if (target.matches('.trans-lang')) { this.target = target.value; this.signature = ''; this.render(); return; }
      if (target.matches('[data-trans="missing"]')) { this.onlyMissing = target.checked; this.filterRows(); return; }
      if (target.matches('.trans-row textarea')) { const row = this.rowList[Number(target.closest('.trans-row').dataset.row)]; if (row) this.commit(row, target.value, false); }
    },
    /** A translation typed (or copied) in a row: one undo step. */
    commit(row, text, copied) {
      if (!row.element.isConnected || !this.target) return;
      const value = this.fromText(row.kind, text), before = deckLanguages.translationOf(row.element, this.target) || '';
      if (before === value || (value && this.sameHtml(before, value))) return;
      editor.nextLabel = ui(copied ? 'editor.historyTranslationCopy' : 'editor.historyTranslation');
      try { editor.edit(() => { this.store(row.element, this.target, value); }, { node: row.element }); } finally { editor.nextLabel = null; }
    },
    /** Every text without a translation gets the original as its translation (names, numbers, words that stay): one undo step. */
    copyEmpty() {
      const todo = this.rowList.filter(row => deckLanguages.translationOf(row.element, this.target) === null);
      if (!todo.length) { this.say(ui('editor.transNothingEmpty')); return; }
      editor.nextLabel = ui('editor.historyTranslationCopy');
      try {
        editor.edit(() => todo.forEach(row => { if (this.store(row.element, this.target, deckLanguages.readUnit(row.element))) editor.changedNodes.add(row.scene); }));
      } finally { editor.nextLabel = null; }
      this.say(ui('editor.transCopied', { count: todo.length }));
    },

    /* ---- Export and import: CSV and XLIFF ---- */
    /** The rows for a file: { slide, id, kind, original, translation }, the words as a person reads them. */
    fileRows() {
      return this.rowList.map(row => ({ slide: row.scene.getAttribute('data-name'), id: row.id, kind: row.kind, original: this.toText(row.kind, deckLanguages.readUnit(row.element)),
        translation: (value => value === null ? '' : this.toText(row.kind, value))(deckLanguages.translationOf(row.element, this.target)) }));
    },
    csvCell(text) { return '"' + String(text).replace(/"/g, '""') + '"'; },
    xmlText(text) { return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); },
    exportFile(format) {
      if (!this.target) return;
      const rows = this.fileRows(), base = currentFileName().replace(/\.html?$/i, '') + '-' + this.target;
      let text, name, type;
      if (format === 'csv') {
        text = '﻿' + [['slide', 'id', 'kind', 'original', this.target]].concat(rows.map(row => [row.slide, row.id, row.kind, row.original, row.translation])).map(line => line.map(cell => this.csvCell(cell)).join(',')).join('\r\n') + '\r\n';
        name = base + '.csv'; type = 'text/csv;charset=utf-8';
      } else {
        text = '<?xml version="1.0" encoding="UTF-8"?>\n<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">\n<file original="' + this.xmlText(currentFileName()) + '" source-language="' + this.originalCode() +
          '" target-language="' + this.target + '" datatype="plaintext">\n<body>\n' + rows.map(row => '<trans-unit id="' + this.xmlText(row.id) + '" resname="' + this.xmlText(row.kind) + '" xml:space="preserve"><source>' + this.xmlText(row.original) +
          '</source><target' + (row.translation ? '' : ' state="needs-translation"') + '>' + this.xmlText(row.translation) + '</target></trans-unit>').join('\n') + '\n</body>\n</file>\n</xliff>\n';
        name = base + '.xlf'; type = 'application/xliff+xml;charset=utf-8';
      }
      downloadFile(name, text, type);
      this.say(ui('editor.transExported', { file: name }));
      showToast(ui('editor.transExported', { file: name }));
    },
    /** The cells of a CSV text (quotes, doubled quotes and line breaks inside quotes; the separator is , ; or a tab). */
    parseCsv(text) {
      const source = String(text).replace(/^﻿/, '');
      const first = source.split(/\r?\n/)[0] || '';
      const separator = [',', ';', '\t'].map(mark => [mark, first.split(mark).length]).sort((a, b) => b[1] - a[1])[0][0];
      const rows = [];
      let row = [], cell = '', quoted = false;
      for (let at = 0; at < source.length; at++) {
        const character = source[at];
        if (quoted) {
          if (character === '"') { if (source[at + 1] === '"') { cell += '"'; at++; } else quoted = false; } else cell += character;
        } else if (character === '"' && !cell) quoted = true;
        else if (character === separator) { row.push(cell); cell = ''; }
        else if (character === '\n' || character === '\r') { if (character === '\r' && source[at + 1] === '\n') at++; row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += character;
      }
      if (cell || row.length) { row.push(cell); rows.push(row); }
      return rows.filter(line => line.some(value => value.trim()));
    },
    /** The entries of a file: { code, entries: [{ id, slide, original, text }] } (code: the language it names, or ''); null when it is no export. */
    readFile(text) {
      if (/^\s*<\?xml|^\s*<xliff/i.test(text)) {
        const xml = new DOMParser().parseFromString(text, 'application/xml');
        if (xml.querySelector('parsererror')) return null;
        const file = xml.querySelector('file'), units = Array.from(xml.querySelectorAll('trans-unit'));
        if (!units.length) return null;
        return { code: file ? (file.getAttribute('target-language') || '').toLowerCase().replace(/_/g, '-') : '', entries: units.map(unit => {
          const id = unit.getAttribute('id') || '', source = unit.querySelector('source'), target = unit.querySelector('target');
          return { id, slide: id.split('#')[0], original: source ? source.textContent : undefined, text: target ? target.textContent : '' };
        }) };
      }
      const table = this.parseCsv(text);
      if (table.length < 2) return null;
      const header = table[0].map(cell => cell.trim().toLowerCase());
      const column = name => header.indexOf(name);
      const known = this.list().map(entry => entry.code);
      let at = header.findIndex((cell, index) => index > 2 && known.includes(cell));
      if (at < 0) at = column('translation');
      if (at < 0) at = header.length - 1;
      const idColumn = column('id'), slideColumn = column('slide'), originalColumn = column('original');
      if (at < 0 || (idColumn < 0 && originalColumn < 0)) return null;
      // the language a column names, even when this deck does not have it (the code of an export; not the words id or translation)
      const named = known.includes(header[at]) ? header[at] : (at > 0 && header[at] !== 'id' && deckLanguages.PATTERN.test(header[at].replace(/_/g, '-')) ? header[at].replace(/_/g, '-') : '');
      return { code: named, entries: table.slice(1).map(line => {
        const id = idColumn >= 0 ? (line[idColumn] || '').trim() : '';
        return { id, slide: slideColumn >= 0 ? (line[slideColumn] || '').trim() : id.split('#')[0], original: originalColumn >= 0 ? line[originalColumn] : undefined, text: line[at] || '' };
      }) };
    },
    /** A file read: each entry goes to the text it names (its id, when the original is still the same, else the same original on that slide). One undo step. */
    importText(text, fileName) {
      const data = this.readFile(text);
      if (!data) { showToast(ui('editor.transImportBad')); return; }
      let code = this.target;
      const named = this.list().find(entry => entry.code === data.code || (data.code && entry.code.split('-')[0] === data.code.split('-')[0]));
      if (data.code && !named) { const words = ui('editor.transImportLanguage', { code: data.code }); this.say(words); showToast(words); return; }   // (its language is not in this presentation: never into another one)
      if (named) {
        if (named.code !== this.target && !askToConfirm(ui('editor.transImportOther', { file: named.name, shown: this.nameOf(this.target) }))) return;
        code = named.code;
      }
      if (!code) return;
      const rows = this.rows(), used = new Set(), changes = [];
      let skipped = 0, same = 0;
      data.entries.forEach(entry => {
        const matches = row => !used.has(row) && (entry.original === undefined || this.sameWords(this.toText(row.kind, deckLanguages.readUnit(row.element)), entry.original));
        const row = rows.find(item => item.id === entry.id && matches(item)) || rows.find(item => (!entry.slide || item.scene.getAttribute('data-name') === entry.slide) && entry.original !== undefined && matches(item));
        if (!row) { skipped++; return; }
        used.add(row);
        if (!String(entry.text).trim()) return;   // (no words: what is there stays)
        const value = this.fromText(row.kind, entry.text);
        if (!value) return;
        const before = deckLanguages.translationOf(row.element, code) || '';
        if (before === value || (before && (this.sameShown(before, value) || this.sameShown(this.cleanHtml(before), value)))) { same++; return; }   // (written the same way after cleaning: nothing to change)
        changes.push([row, value]);
      });
      if (!changes.length) { const words = ui(skipped ? 'editor.transImported' : same ? 'editor.transUpToDate' : 'editor.transImportNothing', { count: 0, skipped, same }); this.say(words); showToast(words); return; }
      this.target = code;
      editor.nextLabel = ui('editor.historyTranslationImport');
      try { editor.edit(() => changes.forEach(([row, value]) => { this.store(row.element, code, value); editor.changedNodes.add(row.scene); })); } finally { editor.nextLabel = null; }
      const words = ui('editor.transImported', { count: changes.length, skipped, same });
      this.say(words);
      showToast(words);
    },

    /* ---- Save one language… ---- */
    /** A window to save a copy with one language written into the HTML (the other languages left out). */
    openSaveOne() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.saveOneTitle'));
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note"></p><label class="editor-field"><span class="saveone-language-label"></span><select class="saveone-language"></select></label>' +
        '<label class="editor-check"><input type="checkbox" class="saveone-view"><span class="saveone-view-label"></span></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary saveone-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), select = box.querySelector('.saveone-language'), view = box.querySelector('.saveone-view');
      box.querySelector('.editor-note').textContent = ui('editor.saveOneNote');
      box.querySelector('.saveone-language-label').textContent = ui('editor.saveOneChoose');
      box.querySelector('.saveone-view-label').textContent = ui('editor.saveOneViewOnly');
      select.replaceChildren(new Option(ui('editor.langOriginal', { name: this.originalName() }), ''), ...this.list().map(entry => new Option(entry.name, entry.code)));
      select.value = this.code();
      view.checked = true;
      box.querySelector('.saveone-go').textContent = ui('editor.saveOneGo');
      box.querySelector('.saveone-go').addEventListener('click', () => {
        const code = select.value, viewOnly = view.checked;
        editor.closeDialog();
        this.saveOne(code, viewOnly);
      });
    },
    /** Writes the copy: the slides in `code` ('' the original), no other language, as a new file (with its own deck id). */
    async saveOne(code, viewOnly) {
      editorCanvas.finishTyping();
      const name = currentFileName().replace(/\.html?$/i, '') + '-' + (code || this.originalCode()) + '.html';
      await editor.writeNewFile(name, editor.serialize(Object.assign({ newFile: true, language: code || this.originalCode() }, viewOnly ? { withoutEditor: true } : {})));
    },
  };

  /* ---- Links between slides… (Slide menu, and All slides › Links between slides; round 19A) ----
     Every link in the file that jumps to a slide, one row each, in slide order: an agenda item (data-goto), a button or
     shape with a link (data-goto), a text link to a slide (<a href="#name">) and the end of an agenda chapter
     (data-until). A row says where the link is, what it says and which slide it goes to. A slide that is not there is
     red (broken). With a talk version chosen, a link from a slide of that version to a slide outside it is flagged
     (a backup slide is a fine target), and the links on slides outside it are dimmed. A click on a row goes to the link
     on its slide; Fix… / Change… picks another slide from a list: one undo step. */
  const linkMap = {
    version: '',       // the id of the talk version looked at ('' : the full talk)
    fixing: -1,        // the row whose list of slides is open
    grid: null,        // the window's content while it is open
    links: [],         // the rows drawn: { scene, element, kind, field, target, label }

    /** Every link of the presentation as rows, in slide order (nothing in the speaker notes: it does not work there). */
    collect() {
      const rows = [];
      editor.modelScenes().forEach(scene => {
        scene.querySelectorAll('[data-goto], [data-until], a[href^="#"]').forEach(element => {
          if (element.closest('.speaker-notes')) return;
          const words = (element.querySelector('b, strong, h3') || element).textContent.replace(/\s+/g, ' ').trim();
          const label = words.length > 48 ? words.slice(0, 46) + '…' : words;
          const goto = (element.getAttribute('data-goto') || '').trim(), until = (element.getAttribute('data-until') || '').trim();
          if (goto) rows.push({ scene, element, kind: element.matches('.agenda-item') ? 'agenda' : 'link', field: 'data-goto', target: goto, label });
          if (until) rows.push({ scene, element, kind: 'until', field: 'data-until', target: until, label });
          const href = element.matches('a[href^="#"]') ? element.getAttribute('href') : '';
          if (href && href.length > 1) {
            let target = href.slice(1).split(/[?&]/)[0];
            try { target = decodeURIComponent(target); } catch (error) { /* the name as written */ }
            rows.push({ scene, element, kind: 'text', field: 'href', target, label });
          }
        });
      });
      return rows;
    },
    /** The facts about a row against the file and the chosen talk version: { broken, backup, outside, leaves }. */
    judge(row, byName, inVersion, places) {
      const target = byName.get(row.target);
      const broken = !target, backup = !!target && target.hasAttribute('data-backup');
      const outside = !!inVersion && !inVersion.has(row.scene.getAttribute('data-name'));   // (the link sits on a slide this version does not show)
      // an agenda item whose chapter ends before it starts (in the order of the version, or of the file): it is a chapter of one slide
      let pair = false;
      if (places && row.kind === 'until' && !outside) {
        const first = row.element.getAttribute('data-goto'), until = row.element.getAttribute('data-until');
        pair = !!first && !!until && places.has(first) && places.has(until) && places.get(until) < places.get(first);
      }
      return { broken, backup, outside, pair, leaves: !!inVersion && !outside && !broken && !backup && !inVersion.has(row.target) };
    },
    /** The place of each slide name in the order presented: the chosen version's own order, else the file's. */
    versionPlaces() {
      const route = this.version ? editorRoutes.routes().find(entry => entry.id === this.version) : null;
      const list = route ? editorRoutes.scenesOf(route) : editor.modelScenes();
      return new Map(list.map((scene, at) => [scene.getAttribute('data-name'), at]));
    },
    /** The slides of the chosen version as a set of names (null for the full talk). */
    versionNames() {
      const route = this.version ? editorRoutes.routes().find(entry => entry.id === this.version) : null;
      return route ? new Set(editorRoutes.scenesOf(route).map(scene => scene.getAttribute('data-name'))) : null;
    },

    /** The All slides tab: how many links, how many broken, and the button. */
    panelHtml() {
      const byName = new Map(editor.modelScenes().map(scene => [scene.getAttribute('data-name'), scene]));
      const rows = this.collect();
      const broken = rows.filter(row => !byName.has(row.target)).length;
      return '<h4 data-ui="linkmap.section"></h4><p class="editor-note">' + escapeHtml(ui('linkmap.panelNote', { count: rows.length, broken })) + '</p>' +
        '<div class="editor-buttons"><button data-action="link-map" data-ui="cmd.linkMap"></button></div>';
    },
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('linkmap.title'), { done: true });
      this.grid = dialog.querySelector('.editor-template-grid');
      this.fixing = -1;
      this.render();
    },
    isShown() { return !!this.grid && this.grid.isConnected && !!this.grid.querySelector('.linkmap-box') && !this.grid.closest('.editor-dialog').hidden; },

    /** Draws the window: the version, the summary and a row per link. */
    render() {
      const scenesNow = editor.modelScenes(), byName = new Map(scenesNow.map(scene => [scene.getAttribute('data-name'), scene]));
      const inVersion = this.versionNames();
      this.links = this.collect();
      const slideName = scene => (scenesNow.indexOf(scene) + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name'));
      const places = this.versionPlaces();
      const facts = this.links.map(row => this.judge(row, byName, inVersion, places));
      const broken = facts.filter(fact => fact.broken).length, leaves = facts.filter(fact => fact.leaves).length, pairs = facts.filter(fact => fact.pair).length;
      const routes = editorRoutes.routes();
      if (this.version && !routes.some(route => route.id === this.version)) this.version = '';
      const versions = '<label class="linkmap-field"><span>' + escapeHtml(ui('linkmap.version')) + '</span><select class="linkmap-version">' +
        '<option value="">' + escapeHtml(ui('linkmap.allSlides')) + '</option>' + routes.map(route => '<option value="' + escapeHtml(route.id) + '"' + (route.id === this.version ? ' selected' : '') + '>' + escapeHtml(route.name) + '</option>').join('') + '</select></label>';
      const slideChoice = (row, fact) => '<div class="linkmap-fixer"><label><span>' + escapeHtml(ui('linkmap.pick')) + '</span><select class="linkmap-pick">' +
        (fact.broken ? '<option value="" disabled selected>' + escapeHtml(ui('linkmap.choose')) + '</option>' : '') + scenesNow.filter(scene => scene !== row.scene || row.kind === 'until').map(scene => {
          const name = scene.getAttribute('data-name'), away = inVersion && !scene.hasAttribute('data-backup') && !inVersion.has(name);
          return '<option value="' + escapeHtml(name) + '"' + (name === row.target ? ' selected' : '') + '>' + escapeHtml(slideName(scene) + (away ? ' (' + ui('linkmap.notInVersion') + ')' : '')) + '</option>';
        }).join('') + '</select></label><button type="button" class="linkmap-use is-primary">' + escapeHtml(ui('linkmap.use')) + '</button><button type="button" class="linkmap-cancel">' + escapeHtml(ui('linkmap.cancel')) + '</button></div>';
      const rowHtml = (row, index) => {
        const fact = facts[index], target = byName.get(row.target);
        const flags = (fact.broken ? '<span class="linkmap-flag is-broken">' + escapeHtml(ui('linkmap.broken')) + '</span>' : '') + (fact.leaves ? '<span class="linkmap-flag is-leaves">' + escapeHtml(ui('linkmap.leaves')) + '</span>' : '') + (fact.pair ? '<span class="linkmap-flag is-leaves">' + escapeHtml(ui('linkmap.badPair')) + '</span>' : '') +
          (fact.backup ? '<span class="linkmap-flag">' + escapeHtml(ui('linkmap.backup')) + '</span>' : '') + (fact.outside ? '<span class="linkmap-flag">' + escapeHtml(ui('linkmap.outside')) + '</span>' : '');
        return '<li class="linkmap-row' + (fact.broken ? ' is-broken' : '') + (fact.leaves ? ' is-leaves' : '') + (fact.pair ? ' is-leaves' : '') + (fact.outside ? ' is-outside' : '') + '" data-index="' + index + '">' +
          '<button type="button" class="linkmap-go" title="' + escapeHtml(ui('linkmap.goTooltip')) + '"><span class="linkmap-from">' + escapeHtml(slideName(row.scene)) + '</span>' +
          '<span class="linkmap-kind">' + escapeHtml(ui('linkmap.kind_' + row.kind)) + (row.label ? ' · “' + escapeHtml(row.label) + '”' : '') + '</span>' +
          '<span class="linkmap-to">→ ' + escapeHtml(target ? slideName(target) : '“' + row.target + '”') + '</span></button>' +
          '<span class="linkmap-flags">' + flags + '</span>' +
          '<button type="button" class="linkmap-fix">' + escapeHtml(ui(fact.broken || fact.leaves || fact.pair ? 'linkmap.fix' : 'linkmap.change')) + '</button>' +
          (this.fixing === index ? slideChoice(row, fact) : '') + '</li>';
      };
      const summary = [ui('linkmap.summary', { count: this.links.length }), broken ? ui('linkmap.summaryBroken', { count: broken }) : '', leaves ? ui('linkmap.summaryLeaves', { count: leaves }) : '', pairs ? ui('linkmap.summaryPair', { count: pairs }) : ''].filter(Boolean).join(' · ');
      this.grid.innerHTML = '<div class="linkmap-box">' + (this.links.length ? '<p class="editor-note is-tip">' + escapeHtml(ui('linkmap.intro')) + '</p>' + (routes.length ? versions : '') +
        '<p class="linkmap-summary' + (broken ? ' has-broken' : '') + '">' + escapeHtml(summary) + '</p><ul class="linkmap-list">' + this.links.map(rowHtml).join('') + '</ul>' :
        '<p class="editor-note">' + escapeHtml(ui('linkmap.none')) + '</p>') + '</div>';
      const box = this.grid.querySelector('.linkmap-box');
      box.addEventListener('click', event => this.onClick(event));
      const select = box.querySelector('.linkmap-version');
      if (select) select.addEventListener('change', () => { this.version = select.value; this.fixing = -1; this.render(); });
      const open = box.querySelector('.linkmap-pick');
      if (open) open.focus({ preventScroll: false });
    },
    onClick(event) {
      const item = event.target.closest('.linkmap-row');
      if (!item) return;
      const index = Number(item.dataset.index), row = this.links[index];
      if (!row) return;
      if (event.target.closest('.linkmap-fix')) { this.fixing = this.fixing === index ? -1 : index; this.render(); }
      else if (event.target.closest('.linkmap-cancel')) { this.fixing = -1; this.render(); }
      else if (event.target.closest('.linkmap-use')) this.use(row, item.querySelector('.linkmap-pick').value);
      else if (event.target.closest('.linkmap-go')) this.goTo(row);
    },
    /** The window closes, the slide opens with the link's element selected. */
    goTo(row) {
      editor.closeDialog();
      editorTools.goToFinding(row.scene, row.element);
      if (editorCanvas.selected) { editor.panelTab = 'element'; editor.renderPanel(); }
    },
    /** The link goes to the slide `name` instead (one undo step), then the window is drawn again. */
    use(row, name) {
      const target = editor.modelScenes().find(scene => scene.getAttribute('data-name') === name);
      if (!target || !row.element.isConnected) { if (!name) showToast(ui('linkmap.choose')); else this.render(); return; }
      editor.nextLabel = ui('linkmap.historyFix', { name: target.getAttribute('data-title') || name });
      try {
        editor.edit(() => {
          if (row.field === 'href') row.element.setAttribute('href', '#' + name);
          else row.element.setAttribute(row.field, name);
        }, { node: row.element });
      } finally { editor.nextLabel = null; }
      this.fixing = -1;
      showToast(ui('linkmap.fixed', { name: target.getAttribute('data-title') || name }));
      if (this.isShown()) this.render();
    },
  };

  /* ---- Pictures and media… (File menu, and All slides › Pictures and media; round 12A) ----
     Every file kept in the ASSETS block (pictures, videos, sounds) with its size in the file, its kind and the slides
     that use it (a click goes there and selects it), biggest first, the fonts as one line; files with the same data
     under two names (Merge duplicates) and files nothing uses (Remove unused; Save drops them too). Replace everywhere…
     swaps a file for a new one on every slide that uses it. Each of these is one undo step. Pictures show as small
     thumbnails made only when their row scrolls into view (the files can be large). */
  const mediaInventory = {
    ATTRIBUTES: ['data-asset', 'data-asset-poster', 'data-asset-background', 'data-narration', 'data-narration-captions'],   // (the last two: a slide's narration and its captions, round 24B)
    grid: null,        // the window's content while it is open
    observer: null,    // draws the thumbnails that come into view

    /** "34 KB" (a file), "4.2 MB" (the whole file). */
    kilobytes(size) { return Math.max(1, Math.round(size / 1024)).toLocaleString() + ' KB'; },
    megabytes(size) { return size >= 1048576 ? (Math.round(size / 104857.6) / 10).toLocaleString() + ' MB' : this.kilobytes(size); },
    /** 'image', 'video', 'audio' or 'other', and the format ("PNG"), from a data: URL. */
    kindOf(dataUrl) {
      const type = (/^data:([a-z]+)\/([a-z0-9.+-]+)/i.exec(String(dataUrl)) || []);
      const kind = ['image', 'video', 'audio'].includes((type[1] || '').toLowerCase()) ? type[1].toLowerCase() : 'other';
      return { kind, format: (type[2] || '').replace(/^svg\+xml$/i, 'svg').replace(/^x-/i, '').replace(/^mpeg$/i, kind === 'audio' ? 'mp3' : 'mpeg').toUpperCase() };
    },
    /** The panel lines in All slides: how many files, their size, the button. */
    panelHtml() {
      const block = editor.model.getElementById('deckAssets');
      const text = block ? block.textContent : '';
      const count = (text.match(/"data:/g) || []).length;
      return '<h4 data-ui="media.section"></h4><p class="editor-note">' + escapeHtml(ui('media.panelNote', { count, size: this.megabytes(text.length) })) + '</p>' +
        '<div class="editor-buttons"><button data-action="media-inventory" data-ui="cmd.mediaInventory"></button></div>';
    },

    /** Who uses which file: { assets, uses: name -> { slides: [scene index …], logo, elsewhere, templates }, groups (same data) }. */
    scan() {
      const assets = editor.modelAssets();
      const stageElement = editor.modelStage();
      const scenesNow = editor.modelScenes();
      const uses = new Map(Object.keys(assets).map(name => [name, { slides: [], hits: [], kinds: new Set(), logo: false, elsewhere: false, templates: false, blocks: false }]));
      const useOf = name => { if (!uses.has(name)) uses.set(name, { slides: [], hits: [], kinds: new Set(), logo: false, elsewhere: false, templates: false, blocks: false, missing: true }); return uses.get(name); };   // (a name no file in the ASSETS block has: missing)
      const selector = this.ATTRIBUTES.map(name => '[' + name + ']').join(', ');
      const namesOf = element => this.ATTRIBUTES.map(attribute => element.getAttribute(attribute)).filter(Boolean);
      editor.model.querySelectorAll(selector).forEach(element => this.ATTRIBUTES.forEach(attribute => {
        const name = element.getAttribute(attribute);
        if (!name) return;
        const use = useOf(name);
        use.kinds.add(this.expectedKind(element, attribute));
        const scene = stageElement.contains(element) ? element.closest('section.scene') : null;
        if (scene) { const index = scenesNow.indexOf(scene); if (index >= 0) { use.hits.push(index); if (!use.slides.includes(index)) use.slides.push(index); } }
        else if (stageElement.contains(element) && element.closest('.logo')) use.logo = true;
        else use.elsewhere = true;
      }));
      editor.model.querySelectorAll('template').forEach(template => template.content.querySelectorAll(selector).forEach(element => namesOf(element).forEach(name => { useOf(name).templates = true; })));
      blockAssetNamesOf(editor.model).forEach(name => { useOf(name).blocks = true; });   // (the master of a reusable block holds the picture)
      rehearsalAudio.keptNamesOf(editor.model).forEach(name => { useOf(name).elsewhere = true; });   // (a rehearsal recording kept in the file: round 33B)
      // the same data under two or more names
      const byData = new Map();
      Object.keys(assets).forEach(name => { const list = byData.get(assets[name]) || []; list.push(name); byData.set(assets[name], list); });
      const groups = Array.from(byData.values()).filter(list => list.length > 1);
      return { assets, uses, groups };
    },
    /** What kind of file an element wants from its asset attribute: 'image', 'video', 'audio' or '' (any). */
    expectedKind(element, attribute) {
      if (attribute === 'data-narration') return 'audio';   // (a slide's narration, round 24B)
      if (attribute === 'data-narration-captions') return '';
      if (attribute !== 'data-asset') return 'image';   // (a poster or a slide background is a picture)
      const tag = element.tagName.toLowerCase();
      return tag === 'img' ? 'image' : tag === 'video' ? 'video' : tag === 'audio' ? 'audio' : '';
    },
    /** The names the slides, layouts or logo use that no file in the ASSETS block has. */
    missingNames(uses) { return Array.from(uses.keys()).filter(name => uses.get(name).missing); },
    isUnused(use) { return !use.slides.length && !use.logo && !use.elsewhere && !use.templates && !use.blocks; },
    /** The copies a merge changes, as [name, the name it keeps]: a copy on the slides, or one nothing else needs. */
    mergeable(groups, uses) {
      const pairs = [];
      groups.forEach(group => {
        const keeper = this.keeperOf(group, uses);
        group.forEach(name => {
          const use = uses.get(name);
          if (name !== keeper && (use.slides.length || use.logo || (!use.templates && !use.elsewhere))) pairs.push([name, keeper]);
        });
      });
      return pairs;
    },
    /** The name a group of same files keeps: the one used most on the slides (then the first). */
    keeperOf(group, uses) {
      return group.slice().sort((a, b) => (uses.get(b).slides.length + (uses.get(b).logo ? 1 : 0)) - (uses.get(a).slides.length + (uses.get(a).logo ? 1 : 0)) || group.indexOf(a) - group.indexOf(b))[0];
    },

    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('media.title'), { done: true });
      this.grid = dialog.querySelector('.editor-template-grid');
      this.render();
    },
    isShown() { return !!this.grid && this.grid.isConnected && !!this.grid.querySelector('.media-box') && !this.grid.closest('.editor-dialog').hidden; },

    /** Draws the window: the sizes, the two buttons, a row per file (biggest first) and the fonts. */
    render() {
      if (this.observer) this.observer.disconnect();
      const { assets, uses, groups } = this.scan();
      const scenesNow = editor.modelScenes();
      const missing = this.missingNames(uses);
      const fontsBlock = editor.model.getElementById('deckFonts');
      const fontsText = fontsBlock ? fontsBlock.textContent : '';
      const fontFamilies = new Set((fontsText.match(/font-family:\s*['"]?[^;'"]+/g) || []).map(found => found.replace(/font-family:\s*['"]?/, '')));
      const sameAs = new Map();
      groups.forEach(group => { const keeper = this.keeperOf(group, uses); group.forEach(name => { if (name !== keeper) sameAs.set(name, keeper); }); });
      const unused = Object.keys(assets).filter(name => this.isUnused(uses.get(name)));
      const merges = this.mergeable(groups, uses);
      const shrinkable = mediaShrink.candidates({ assets, uses }).length;   // Make smaller… (round 23B)
      const mediaSize = Object.keys(assets).reduce((sum, name) => sum + String(assets[name]).length, 0);
      const rows = Object.keys(assets).map(name => ({ name, size: String(assets[name]).length })).sort((a, b) => b.size - a.size);
      const rowHtml = ({ name, size }) => {
        const { kind, format } = this.kindOf(assets[name]);
        const use = uses.get(name);
        const icon = kind === 'video' ? '▶' : kind === 'audio' ? '♪' : kind === 'image' ? '' : '•';
        const slides = this.slideButtons(use, scenesNow);
        const where = [slides, use.logo ? '<span class="media-place">' + escapeHtml(ui('media.logo')) + '</span>' : '', use.templates ? '<span class="media-place">' + escapeHtml(ui('media.layouts')) + '</span>' : '',
          use.blocks ? '<span class="media-place">' + escapeHtml(ui('media.blocks')) + '</span>' : '', use.elsewhere ? '<span class="media-place">' + escapeHtml(ui('media.elsewhere')) + '</span>' : ''].filter(Boolean).join('');
        return '<li class="media-row" data-name="' + escapeHtml(name) + '">' +
          '<span class="media-thumb" aria-hidden="true">' + (kind === 'image' ? '<canvas width="144" height="96"></canvas>' : '<span class="media-icon">' + icon + '</span>') + '</span>' +
          '<div class="media-text"><b class="media-name">' + escapeHtml(name) + '</b>' +
          '<span class="media-meta">' + escapeHtml(ui('media.kind_' + kind) + (format ? ' · ' + format : '') + ' · ' + this.kilobytes(size)) + '</span>' +
          (where ? '<span class="media-uses"><span>' + escapeHtml(ui('media.usedOn')) + '</span>' + where + '</span>' : '') +
          (this.isUnused(use) ? '<span class="media-flag is-unused">' + escapeHtml(ui('media.unused')) + '</span>' : '') +
          (sameAs.has(name) ? '<span class="media-flag is-same">' + escapeHtml(ui('media.sameAs', { name: sameAs.get(name) })) + '</span>' : '') + '</div>' +
          (!/^data:text\/vtt/i.test(String(assets[name])) && (use.slides.length || use.logo) ? '<button type="button" class="media-replace" title="' + escapeHtml(ui('media.replaceTooltip')) + '">' + escapeHtml(ui('media.replace')) + '</button>' : '') + '</li>';
      };
      // a file the slides name that is not in the presentation: its own row, each occurrence linked to its slide, and Relink…
      const missingHtml = name => {
        const use = uses.get(name);
        const where = [this.slideButtons(use, scenesNow, true), use.logo ? '<span class="media-place">' + escapeHtml(ui('media.logo')) + '</span>' : '', use.templates ? '<span class="media-place">' + escapeHtml(ui('media.layouts')) + '</span>' : '',
          use.blocks ? '<span class="media-place">' + escapeHtml(ui('media.blocks')) + '</span>' : '', use.elsewhere ? '<span class="media-place">' + escapeHtml(ui('media.elsewhere')) + '</span>' : ''].filter(Boolean).join('');
        return '<li class="media-row is-missing" data-name="' + escapeHtml(name) + '">' +
          '<span class="media-thumb" aria-hidden="true"><span class="media-icon">⚠</span></span>' +
          '<div class="media-text"><b class="media-name">' + escapeHtml(name) + '</b>' +
          '<span class="media-flag is-missing">' + escapeHtml(ui('media.missingFlag')) + '</span>' +
          (where ? '<span class="media-uses"><span>' + escapeHtml(ui('media.usedOn')) + '</span>' + where + '</span>' : '') + '</div>' +
          '<button type="button" class="media-relink" title="' + escapeHtml(ui('media.relinkTooltip')) + '">' + escapeHtml(ui('media.relink')) + '</button></li>';
      };
      const fontsRow = fontsText.length ? { name: '', size: fontsText.length, fonts: true } : null;
      const list = missing.map(missingHtml).join('') + rows.concat(fontsRow ? [fontsRow] : []).sort((a, b) => b.size - a.size).map(row => row.fonts ?
        '<li class="media-row is-fonts"><span class="media-thumb" aria-hidden="true"><span class="media-icon">Aa</span></span><div class="media-text"><b class="media-name">' + escapeHtml(ui('media.fonts')) + '</b>' +
        '<span class="media-meta">' + escapeHtml(ui('media.fontsMeta', { count: fontFamilies.size, size: this.kilobytes(row.size) })) + '</span></div></li>' : rowHtml(row)).join('');
      this.grid.innerHTML = '<div class="media-box">' +
        '<p class="media-summary"><b class="media-total">' + escapeHtml(ui('media.total', { size: '…' })) + '</b><span>' + escapeHtml(ui('media.parts', { size: this.megabytes(mediaSize), count: rows.length, fonts: this.megabytes(fontsText.length) })) + '</span></p>' +
        '<div class="editor-buttons media-actions">' +
        (merges.length ? '<button type="button" class="media-merge" title="' + escapeHtml(ui('media.mergeTooltip')) + '">' + escapeHtml(ui('media.merge', { count: merges.length })) + '</button>' : '') +
        (unused.length ? '<button type="button" class="media-remove" title="' + escapeHtml(ui('media.removeTooltip')) + '">' + escapeHtml(ui('media.remove', { count: unused.length })) + '</button>' : '') +
        (shrinkable ? '<button type="button" class="media-shrink" title="' + escapeHtml(ui('media.shrinkTooltip')) + '">' + escapeHtml(ui('media.shrink', { count: shrinkable })) + '</button>' : '') + '</div>' +
        (missing.length ? '<p class="editor-note is-warning">' + escapeHtml(ui('media.missingNote', { count: missing.length })) + '</p>' : '') +
        (rows.length || missing.length ? '<p class="editor-note is-tip">' + escapeHtml(ui('media.intro')) + '</p>' : '<p class="editor-note">' + escapeHtml(ui('media.none')) + '</p>') +
        '<ul class="media-list">' + list + '</ul></div>';
      const box = this.grid.querySelector('.media-box');
      box.addEventListener('click', event => this.onClick(event));
      // the size of the file as Save writes it (unused files left out), worked out just after the window shows
      setTimeout(() => {
        if (!box.isConnected) return;
        const total = runSafely('file size', () => new Blob([editor.serialize()]).size, 0);
        const label = box.querySelector('.media-total');
        if (label && total) label.textContent = ui('media.total', { size: this.megabytes(total) });
      }, 30);
      // thumbnails: only for the rows on screen, one small picture each
      const canvases = Array.from(box.querySelectorAll('.media-thumb canvas'));
      if (typeof IntersectionObserver === 'function') {
        this.observer = new IntersectionObserver(entries => entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          this.observer.unobserve(entry.target);
          const row = entry.target.closest('.media-row');
          this.drawThumbnail(entry.target, assets[row.dataset.name]);
        }));
        canvases.forEach(canvas => this.observer.observe(canvas));
      }
    },
    /** One button per place on the slides that uses the file (a slide that uses it twice gets two: "3. Title (2 of 2)" when `each`), a click goes there. */
    slideButtons(use, scenesNow, each) {
      const places = each ? use.hits : use.slides;
      return places.map((index, position) => {
        const nth = each ? use.hits.slice(0, position).filter(other => other === index).length : 0;
        const total = each ? use.hits.filter(other => other === index).length : 1;
        const label = (index + 1) + '. ' + (scenesNow[index].getAttribute('data-title') || scenesNow[index].getAttribute('data-name')) + (total > 1 ? ' ' + ui('media.nthOf', { n: nth + 1, total }) : '');
        return '<button type="button" class="media-go" data-go="' + index + '" data-nth="' + nth + '" title="' + escapeHtml(ui('media.goTo', { number: index + 1 })) + '">' + escapeHtml(label) + '</button>';
      }).join('');
    },
    /** A small picture of a picture file on its row's canvas (drawn at a reduced size where the browser can). */
    async drawThumbnail(canvas, dataUrl) {
      try {
        let picture = null;
        try { picture = await createImageBitmap(await (await fetch(dataUrl)).blob(), { resizeWidth: canvas.width * 2, resizeQuality: 'medium' }); } catch (error) { picture = null; }
        if (!picture) { picture = new Image(); picture.src = dataUrl; await picture.decode(); }
        const width = picture.width || 300, height = picture.height || 150;
        const scale = Math.min(canvas.width / width, canvas.height / height);
        const context = canvas.getContext('2d');
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(picture, (canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2, width * scale, height * scale);
        if (picture.close) picture.close();
      } catch (error) { canvas.classList.add('is-broken'); }
    },

    onClick(event) {
      const go = event.target.closest('.media-go');
      const row = event.target.closest('.media-row');
      if (go) this.goTo(Number(go.dataset.go), row.dataset.name, Number(go.dataset.nth) || 0);
      else if (event.target.closest('.media-relink')) this.pickRelink(row.dataset.name);
      else if (event.target.closest('.media-replace')) this.pickReplacement(row.dataset.name);
      else if (event.target.closest('.media-merge')) this.mergeDuplicates();
      else if (event.target.closest('.media-remove')) this.removeUnused();
      else if (event.target.closest('.media-shrink')) mediaShrink.open();
    },
    /** A slide that uses the file: the window closes, the slide opens with the element that shows it selected. */
    goTo(index, name, nth) {
      const scene = editor.modelScenes()[index];
      if (!scene) return;
      editor.closeDialog();
      editor.select(scene);
      const canvasScene = editorCanvas.scene;
      if (!canvasScene) return;
      const found = [canvasScene].concat(Array.from(canvasScene.querySelectorAll('*'))).filter(element => this.ATTRIBUTES.some(attribute => element.getAttribute(attribute) === name));
      const target = found[Math.min(nth || 0, found.length - 1)];   // (the nth place on that slide)
      if (target && target !== canvasScene) { editorCanvas.selectElement(target); editor.panelTab = 'element'; editor.renderPanel(); }
    },
    /** Every element on the slides and the logo that names `from` names `to` instead; returns how many. */
    repoint(from, to) {
      let count = 0;
      const stageElement = editor.modelStage();
      stageElement.querySelectorAll(this.ATTRIBUTES.map(name => '[' + name + ']').join(', ')).forEach(element => this.ATTRIBUTES.forEach(attribute => {
        if (element.getAttribute(attribute) !== from) return;
        element.setAttribute(attribute, to);
        if (attribute === 'data-asset') element.removeAttribute('src');   // (the canvas and the page put the file in from the name)
        if (attribute === 'data-asset-poster') element.removeAttribute('poster');
        let top = element;
        while (top.parentElement && top.parentElement !== stageElement) top = top.parentElement;
        editor.changedNodes.add(top);   // (the undo step reads this slide again)
        count++;
      }));
      count += editorBlocks.repointAssets(from, to);   // (the masters of reusable blocks name the file too)
      return count;
    },
    /** Runs `work` as one undo step named `label`, then draws the window again. */
    change(label, work) {
      let result;
      editor.nextLabel = label;
      try { editor.edit(() => { result = work(); }); } finally { editor.nextLabel = null; }
      if (this.isShown()) this.render();
      return result;
    },
    mergeDuplicates() {
      const merged = this.change(ui('media.historyMerge'), () => {
        const { assets, uses, groups } = this.scan();
        const pairs = this.mergeable(groups, uses);
        pairs.forEach(([name, keeper]) => {
          this.repoint(name, keeper);
          if (!uses.get(name).templates && !uses.get(name).elsewhere) delete assets[name];   // (a layout of + Slide still names it: it stays for that)
        });
        writeAssetsOf(editor.model, assets);
        return pairs.length;
      });
      showToast(ui('media.merged', { count: merged }));
    },
    removeUnused() {
      const removed = this.change(ui('media.historyRemove'), () => {
        const { assets, uses } = this.scan();
        const names = Object.keys(assets).filter(name => this.isUnused(uses.get(name)));
        names.forEach(name => { delete assets[name]; });
        writeAssetsOf(editor.model, assets);
        return names.length;
      });
      showToast(ui('media.removed', { count: removed }));
    },
    /** Replace everywhere…: a file of the same kind is chosen; every place that uses this file shows it (one undo step). */
    pickReplacement(name) {
      if (/^data:text\/vtt/i.test(String(editor.modelAssets()[name]))) return;   // (captions are replaced with Captions… on their video, not as a picture)
      const { kind } = this.kindOf(editor.modelAssets()[name]);
      const accept = kind === 'other' ? '' : kind + '/*';
      editorCanvas.pickFile(accept, file => {
        if (accept && !String(file.type).startsWith(kind + '/')) { showToast(ui('media.wrongKind', { kind: ui('media.kind_' + kind) })); return; }
        editorCanvas.readFile(file, dataUrl => this.replaceEverywhere(name, dataUrl), { kind: 'replace-everywhere', name });
      });
    },
    /** Relink…: a file is chosen for a name the slides use that has no file; every place that names it shows the file (one undo step). */
    pickRelink(name) {
      const kinds = Array.from(this.scan().uses.get(name).kinds);
      const kind = kinds.length === 1 ? kinds[0] : '';   // (a name used as picture and as video: any file)
      const accept = kind ? kind + '/*' : 'image/*,video/*,audio/*';
      editorCanvas.pickFile(accept, file => {
        if (kind && !String(file.type).startsWith(kind + '/')) { showToast(ui('media.wrongKind', { kind: ui('media.kind_' + kind) })); return; }
        editorCanvas.readFile(file, dataUrl => this.relink(name, dataUrl), { kind: 'relink', name });
      });
    },
    /** The file is kept under the missing name itself, so every reference (slides, logo, layouts of + Slide) is whole again with no markup changed. */
    relink(name, dataUrl) {
      const places = this.change(ui('media.historyRelink'), () => {
        const { assets, uses } = this.scan();
        const use = uses.get(name);
        if (!use || !use.missing) return 0;
        assets[name] = dataUrl;
        this.repoint(name, name);   // (the canvas and the page put the file in from the name: stale copies go from the slides)
        writeAssetsOf(editor.model, assets);
        return use.hits.length + (use.logo ? 1 : 0) + (use.templates ? 1 : 0) + (use.elsewhere ? 1 : 0) + (use.blocks ? 1 : 0);
      });
      showToast(ui('media.relinked', { name, count: places }));
    },
    replaceEverywhere(name, dataUrl) {
      const places = this.change(ui('media.historyReplace'), () => {
        const { assets, uses } = this.scan();
        const use = uses.get(name);
        const extensionOf = text => ((/^data:[a-z]+\/([a-z0-9.+-]+)/i.exec(text) || [])[1] || '').toLowerCase();
        let count = use.slides.length + (use.logo ? 1 : 0);
        if (!use.templates && !use.elsewhere && extensionOf(assets[name]) === extensionOf(dataUrl)) {
          assets[name] = dataUrl;   // the same name, the new data: every use shows it
          this.repoint(name, name);   // (no new name: only the stale copies of the old file go from the slides)
        } else {
          const newName = addAsset(assets, dataUrl, name.replace(/^img\//, '').replace(/\.[^.]+$/, '') + '-new');
          count = this.repoint(name, newName);
          if (!use.templates && !use.elsewhere) delete assets[name];
        }
        writeAssetsOf(editor.model, assets);
        return count;
      });
      showToast(ui('media.replaced', { name, count: places }));
    },
  };
  /* ---- Review copies (round 23B; the reviewer's side is reviewMode, section 22b) ----
     Save a copy for review: a copy without editor, presenter view and speaker notes, marked data-review. Import review
     comments…: the .json a reviewer downloaded. Each comment becomes an editor note (data-editor-note, the "Comment" field
     of the Element tab) on the element it names, or on the slide's first heading when that element is gone, written
     "[Name] text" after any note already there. The ids of the comments added are kept on that element (data-review-ids),
     so the same file imported again adds nothing twice. One undo step. */
  const editorReview = {
    /** Save a copy for review…: asks where to put the file, like the other copies to share. */
    async exportCopy() {
      editorCanvas.finishTyping();
      this.ensureIds();
      const name = currentFileName().replace(/\.html?$/i, '') + '-review.html';
      await editor.writeNewFile(name, editor.serialize({ withoutEditor: true, withoutPresenter: true, withoutNotes: true, review: true }));
    },
    importFile() {
      editorCanvas.finishTyping();
      editorCanvas.pickFile('.json,application/json', file => file.text().then(text => this.importText(text)).catch(() => showToast(ui('editor.reviewUnreadable'))));
    },
    /** Gives every element a reviewer can name a stable id (data-rid, kept in this file, so a comment finds its element again after
        elements were moved, copied or reworded). An element that has one keeps it; a copy of it in the same slide gets a new one. */
    ensureIds() {
      const scenes = editor.modelScenes();
      const modelDeck = editor.model.getElementById('deck');
      let next = Math.max(0, parseInt(modelDeck && modelDeck.getAttribute('data-rid-next'), 10) || 0);   // (the counter only goes up: the id of a deleted element is never given again)
      scenes.forEach(scene => scene.querySelectorAll('[data-rid]').forEach(element => { const n = parseInt(element.getAttribute('data-rid').slice(1), 36); if (n >= next) next = n + 1; }));
      let touched = 0;
      scenes.forEach(scene => {
        const used = new Set();
        scene.querySelectorAll('*').forEach(element => {
          if (element.closest('aside, style, script, [data-fx-runtime]') || !reviewMode.textOf(element)) return;
          const have = element.getAttribute('data-rid');
          if (have && /^[\w-]{1,20}$/.test(have) && !used.has(have)) { used.add(have); return; }
          const id = 'e' + (next++).toString(36);
          element.setAttribute('data-rid', id);
          used.add(id);
          editor.changedNodes.add(scene);
          touched++;
        });
      });
      if (modelDeck && next > 0 && modelDeck.getAttribute('data-rid-next') !== String(next)) { modelDeck.setAttribute('data-rid-next', String(next)); if (!touched) editor.changed(); }
      if (touched) { editor.changed(); editor.renderAll(); }   // (the ids are part of the file from the next Save on; no undo step: nothing visible changed; the canvas is drawn again so that what is typed on it keeps them)
      return touched;
    },
    /** Takes the review ids (data-rid) off a copy and everything inside it: a duplicate, a paste or a block use gets new ones from ensureIds. */
    stripIds(copy) {
      [copy].concat(Array.from(copy.querySelectorAll('[data-rid]'))).forEach(node => node.removeAttribute('data-rid'));
    },
    /** A short code of a text (for a comment that came without an id). */
    codeOf(text) {
      let code = 5381;
      for (let at = 0; at < text.length; at++) code = ((code * 33) ^ text.charCodeAt(at)) >>> 0;
      return code.toString(36);
    },
    /** The element a comment is written on in the editor's slide: the one it names ({ element, placed: true }), else a slide-level
        note on the first heading or element ({ element, placed: false }: the note says so). */
    placeFor(scene, comment) {
      const found = reviewMode.findElement(scene, comment.target);
      if (found) return { element: found, placed: true };
      return { element: scene.querySelector('h1, h2, h3') || Array.from(scene.children).find(child => !/^(aside|style|script)$/i.test(child.localName)) || scene, placed: false };
    },
    /** The comments of a downloaded file are added as editor notes. Returns { added, skipped, name } (null: not a review file). */
    importText(text) {
      const data = parseJsonOr(text, null);
      if (!data || data.type !== 'deck-review-comments' || !Array.isArray(data.comments)) { showToast(ui('editor.reviewUnreadable')); return null; }
      if (data.deck && data.deck !== DECK_ID.replace(/-copy-[a-z0-9]+$/, '') && !askToConfirm(ui('editor.reviewOtherDeck', { title: String(data.title || '').slice(0, 80) }))) return null;
      const name = String(data.reviewer || '').replace(/\s+/g, ' ').trim().slice(0, 40) || ui('editor.reviewAnonymous');
      const byName = new Map(editor.modelScenes().map(scene => [scene.getAttribute('data-name'), scene]));
      const seen = new Set();
      editor.model.querySelectorAll('[data-review-ids]').forEach(element => element.getAttribute('data-review-ids').split(' ').forEach(id => seen.add(id)));
      const fresh = [];
      data.comments.slice(0, 500).forEach(comment => {
        const text = comment && typeof comment.text === 'string' ? comment.text.replace(/\s+/g, ' ').trim().slice(0, 300) : '';
        const scene = comment ? byName.get(comment.slide) : null;
        if (!text || !scene) return;
        const id = typeof comment.id === 'string' && /^[\w-]{1,60}$/.test(comment.id) ? comment.id : 'h' + this.codeOf(name + '|' + comment.slide + '|' + text);
        if (seen.has(id)) return;
        seen.add(id);
        fresh.push({ id, scene, comment, text });
      });
      const skipped = data.comments.length - fresh.length;
      if (!fresh.length) { showToast(ui('editor.reviewNothingNew')); return { added: 0, skipped, name }; }
      editor.nextLabel = ui('editor.reviewHistory');
      let unplaced = 0;
      try {
        editor.edit(() => fresh.forEach(({ id, scene, comment, text }) => {
          const { element, placed } = this.placeFor(scene, comment);
          if (!placed && comment.target) unplaced++;   // (a comment of the whole slide has no element to lose)
          const note = (element.getAttribute('data-editor-note') || '').trim();
          element.setAttribute('data-editor-note', (note ? note + '\n' : '') + '[' + name + '] ' + (!placed && comment.target ? ui('editor.reviewUnplaced') + ' ' : '') + text);
          element.setAttribute('data-review-ids', ((element.getAttribute('data-review-ids') || '') + ' ' + id).trim());
          editor.changedNodes.add(scene);
        }));
      } finally { editor.nextLabel = null; }
      showToast([ui('editor.reviewImported', { count: fresh.length, name }), unplaced ? ui('editor.reviewUnplacedCount', { count: unplaced }) : '', skipped ? ui('editor.reviewSkipped', { count: skipped }) : ''].filter(Boolean).join(' '));
      return { added: fresh.length, skipped, unplaced, name };
    },
  };

  /* ---- Narration (round 24B; the player is narratedPlay, section 16) ----
     Slide › Narration…: a window to record your voice for the slide on screen (the microphone is asked for only when you press
     Record), play it, delete it, or use an audio file instead. The sound is kept in the ASSETS block like a sound on a slide; the
     slide names it in data-narration and its length in data-narration-length. While you record, Next click (or the Right arrow key)
     marks the moment a click step appears: data-narration-steps="1.2,4.8". Captions: a WebVTT or SubRip file (Add captions file…),
     kept as data-narration-captions. Each change is ONE undo step. File › Save a narrated copy… writes the self-running copy. */
  const editorNarration = {
    TYPES: ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'],   // what a recording may be made as, best first
    ALLOWED: { 'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/mp4', 'audio/mpeg': 'audio/mpeg', 'audio/mp3': 'audio/mpeg', 'audio/wav': 'audio/wav', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/x-m4a': 'audio/x-m4a', 'audio/aac': 'audio/aac' },
    state: 'idle',        // 'idle' or 'recording'
    box: null,            // the window's content while it is open
    name: '',             // the data-name of the slide the window is about (its element is found again each time: Undo replaces the model)
    recorder: null,
    stream: null,
    chunks: [],
    steps: [],            // the click moments marked while recording (seconds)
    startedAt: 0,
    stoppedAt: 0,
    timer: 0,
    keyHandler: null,
    watcher: null,        // watches the window being closed
    player: null,         // the preview sound
    note: '',             // the last click marked, shown under the status

    /** "12.4 s". */
    secondsText(seconds) { return ui('editor.narrationSeconds', { seconds: (Math.round(seconds * 10) / 10).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }); },
    /** The times written in data-narration-steps as numbers. */
    markedTimes(scene) { return String(scene.getAttribute('data-narration-steps') || '').split(',').map(text => parseFloat(text)).filter(time => Number.isFinite(time) && time >= 0); },
    /** The number of captions lines of the slide's narration. */
    captionCount(scene) {
      const name = scene.getAttribute('data-narration-captions');
      return name ? mediaCaptions.parse(mediaCaptions.textOfUrl(editor.modelAssets()[name])).length : 0;
    },

    /** The slide of the model the window is about (null when it is gone). */
    sceneNow() { return editor.modelScenes().find(scene => scene.getAttribute('data-name') === this.name) || null; },

    /** Slide › Narration…: the window for the slide on screen. */
    open() {
      editorCanvas.finishTyping();
      if (!editor.selected) return;
      this.name = editor.selected.getAttribute('data-name');
      this.note = '';
      const dialog = editor.openDialog(ui('editor.narrationTitle'), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      const button = (name, key, extra) => '<button type="button" data-narr="' + name + '"' + (extra || '') + '>' + escapeHtml(ui(key)) + '</button>';
      grid.innerHTML = '<div class="narr"><p class="editor-note narr-intro">' + escapeHtml(ui('editor.narrationIntro')) + '</p>' +
        '<p class="narr-status" role="status" aria-live="polite"></p><p class="narr-steps"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('record', 'editor.narrationRecord', ' class="is-primary"') + button('next-click', 'editor.narrationNextClick') + button('play', 'editor.narrationPlay') +
        button('delete', 'editor.narrationDelete') + button('import', 'editor.narrationImport') + button('routes', 'cmd.lessonRoutes') + '</div>' +
        '<h4>' + escapeHtml(ui('editor.narrationCaptions')) + '</h4><p class="narr-captions"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('captions-add', 'editor.narrationCaptionsAdd') + button('captions-remove', 'editor.narrationCaptionsRemove') + '</div>' +
        '<h4>' + escapeHtml(ui('editor.narrationMedia')) + '</h4><p class="narr-media-note"></p>' +
        '<select class="narr-media" data-narr-media aria-label="' + escapeHtml(ui('editor.narrationMedia')) + '"><option value="duck">' + escapeHtml(ui('editor.narrationMediaDuck')) + '</option><option value="pause">' + escapeHtml(ui('editor.narrationMediaPause')) + '</option><option value="both">' + escapeHtml(ui('editor.narrationMediaBoth')) + '</option></select></div>';
      this.box = grid.querySelector('.narr');
      this.box.addEventListener('click', event => { const target = event.target.closest('[data-narr]'); if (target) this.onClick(target.dataset.narr); });
      this.box.addEventListener('change', event => { if (event.target.matches('[data-narr-media]')) this.setMediaPolicy(event.target.value); });
      this.watcher = new MutationObserver(() => { if (dialog.hidden) this.finish(false); });
      this.watcher.observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      this.draw();
    },
    /** The window's lines and buttons from what the slide has now. */
    draw() {
      const box = this.box, scene = this.sceneNow();
      if (!box || !box.isConnected || !scene) return;
      const has = scene.hasAttribute('data-narration'), recording = this.state === 'recording', total = stepsOf(scene);
      const length = parseFloat(scene.getAttribute('data-narration-length')) || 0;
      const marked = recording ? this.steps : this.markedTimes(scene);
      const set = (selector, text) => { box.querySelector(selector).textContent = text; };
      set('.narr-status', recording ? ui('editor.narrationRecording', { time: this.secondsText((performance.now() - this.startedAt) / 1000) }) : has ? ui('editor.narrationInfo', { length: length ? this.secondsText(length) : '?' }) : ui('editor.narrationNone'));
      set('.narr-steps', this.note || (!total ? ui('editor.narrationNoSteps') : has || recording ? ui('editor.narrationStepsInfo', { done: Math.min(marked.length, total), total, times: marked.length ? marked.map(time => this.secondsText(time)).join(', ') : '–' }) : ''));
      const setButton = (name, text, disabled) => { const item = box.querySelector('[data-narr="' + name + '"]'); if (text) item.textContent = text; item.disabled = !!disabled; };
      setButton('record', ui(recording ? 'editor.narrationStop' : 'editor.narrationRecord'), false);
      setButton('next-click', '', !recording || !total);
      setButton('play', ui(this.player && !this.player.paused ? 'editor.narrationPause' : 'editor.narrationPlay'), recording || !has);
      setButton('delete', '', recording || !has);
      setButton('import', '', recording);
      const cues = this.captionCount(scene);
      set('.narr-captions', cues ? ui('editor.narrationCaptionsCount', { count: cues }) : ui('editor.narrationCaptionsNone'));
      setButton('captions-add', '', recording || !has);
      setButton('captions-remove', '', recording || !scene.hasAttribute('data-narration-captions'));
      const hasClips = !!scene.querySelector(MEDIA_PLAYED), policy = box.querySelector('[data-narr-media]');   // (the slide's own video or sound: how it shares the sound with the voice)
      policy.value = ['pause', 'both'].includes(scene.getAttribute('data-narration-media')) ? scene.getAttribute('data-narration-media') : 'duck';
      policy.disabled = recording || !hasClips;
      set('.narr-media-note', hasClips ? '' : ui('editor.narrationMediaNone'));
    },
    /** The slide's own clips and the voice: "duck" (the default), "pause" or "both" (data-narration-media; one undo step). */
    setMediaPolicy(value) {
      const slide = this.sceneNow();
      if (!slide || !['duck', 'pause', 'both'].includes(value)) return;
      if ((slide.getAttribute('data-narration-media') || 'duck') === value) return;
      this.change('editor.narrationHistoryMedia', (assets, scene) => { if (value === 'duck') scene.removeAttribute('data-narration-media'); else scene.setAttribute('data-narration-media', value); });
    },
    onClick(what) {
      if (what === 'record') { if (this.state === 'recording') this.stop(); else this.record(); }
      else if (what === 'next-click') this.markClick();
      else if (what === 'play') this.togglePlay();
      else if (what === 'delete') this.remove();
      else if (what === 'import') this.importFile();
      else if (what === 'captions-add') this.addCaptions();
      else if (what === 'captions-remove') this.removeCaptions();
      else if (what === 'routes' && this.state !== 'recording') editorLessonRoutes.open();   // (Preview every route, round 33B)
    },
    /** The window closed (replaced: another window took its place): a closed window keeps its recording, a replaced one throws it away; the preview stops. */
    finish(replaced) {
      if (this.watcher) { this.watcher.disconnect(); this.watcher = null; }
      if (this.state === 'recording') { if (replaced) this.discard(); else this.stop(); }
      this.stopPlayer();
      this.box = null;
    },
    /** Called when any window opens (editor.openDialog): if it takes the place of the narration window, the recording is dropped and the microphone freed. */
    replaced() { if (this.box) this.finish(true); },
    /** Throws a recording away: the microphone is freed, the Next click key and the timer go, nothing is saved. */
    discard() {
      clearInterval(this.timer);
      this.timer = 0;
      if (this.keyHandler) { document.removeEventListener('keydown', this.keyHandler, true); this.keyHandler = null; }
      const recorder = this.recorder, stream = this.stream;
      this.recorder = null;
      this.stream = null;
      this.state = 'idle';
      this.chunks = [];
      this.steps = [];
      if (recorder) { recorder.discarded = true; if (recorder.state !== 'inactive') { try { recorder.stop(); } catch (error) { /* already stopped */ } } }
      if (stream) stream.getTracks().forEach(track => track.stop());
    },

    /* ---- Recording ---- */
    /** Starts recording: the browser asks for the microphone now, not before. */
    async record() {
      if (this.state !== 'idle' || !this.sceneNow()) return;
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function' || typeof MediaRecorder !== 'function') { showToast(ui('editor.narrationNoRecorder')); return; }
      this.stopPlayer();
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (error) { showToast(ui('editor.narrationNoMic')); return; }
      if (!this.box || !this.box.isConnected || this.state !== 'idle') { stream.getTracks().forEach(track => track.stop()); return; }   // (the window closed while the browser asked)
      const type = this.TYPES.find(candidate => MediaRecorder.isTypeSupported(candidate)) || '';
      let recorder;
      try { recorder = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream); } catch (error) { stream.getTracks().forEach(track => track.stop()); showToast(ui('editor.narrationNoRecorder')); return; }
      this.stream = stream;
      this.recorder = recorder;
      this.chunks = [];
      this.steps = [];
      this.note = '';
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) this.chunks.push(event.data); });
      recorder.addEventListener('stop', () => this.recorded(recorder));
      recorder.start(500);
      this.startedAt = performance.now();
      this.state = 'recording';
      this.keyHandler = event => {
        if (!this.box || !this.box.isConnected) { this.discard(); return; }   // (the window is gone: the keys are the deck's again)
        if ((event.key === 'ArrowRight' || event.key === 'PageDown') && !event.repeat) { event.preventDefault(); event.stopPropagation(); this.markClick(); } else if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); event.stopPropagation(); }
      };
      document.addEventListener('keydown', this.keyHandler, true);
      this.timer = setInterval(() => { if (!this.box || !this.box.isConnected) this.discard(); else this.draw(); }, 200);
      this.draw();
      const next = this.box.querySelector('[data-narr="next-click"]');
      (next.disabled ? this.box.querySelector('[data-narr="record"]') : next).focus();
    },
    /** Next click: the time of the next click step is marked. */
    markClick() {
      const scene = this.sceneNow(), total = scene ? stepsOf(scene) : 0;
      if (this.state !== 'recording' || !total) return;
      if (this.steps.length >= total) { showToast(ui('editor.narrationAllMarked', { total })); return; }
      const time = Math.round((performance.now() - this.startedAt) / 100) / 10;
      this.steps.push(time);
      this.note = ui('editor.narrationClickMarked', { number: this.steps.length, total, time: this.secondsText(time) });
      this.draw();
    },
    stop() {
      if (this.state !== 'recording' || !this.recorder) return;
      this.stoppedAt = performance.now();
      this.state = 'idle';
      clearInterval(this.timer);
      document.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = null;
      if (this.recorder.state !== 'inactive') this.recorder.stop();
      this.draw();
    },
    /** The recorder finished: the sound goes into the slide as one undo step. */
    async recorded(recorder) {
      if (this.stream) this.stream.getTracks().forEach(track => track.stop());   // (the microphone is free again)
      this.stream = null;
      this.recorder = null;
      if (recorder.discarded) return;   // (thrown away: the window was replaced or closed without keeping it)
      const timed = Math.max(0.1, Math.round((this.stoppedAt - this.startedAt) / 100) / 10);
      const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
      const marked = this.steps.slice();
      this.chunks = [];
      if (!blob.size) { showToast(ui('editor.narrationNoSound')); this.draw(); return; }
      const dataUrl = this.normalized(await this.readAsDataUrl(blob));
      if (!dataUrl) { showToast(ui('editor.narrationNoRecorder')); this.draw(); return; }
      const length = (await this.measure(dataUrl)) || timed;   // (the length of the sound itself; the clock only when the browser cannot tell)
      const latest = Math.max(0, Math.round((length - 0.5) * 10) / 10);   // (a step marked at the very end still shows before the sound ends)
      this.keep(dataUrl, length, marked.map(time => Math.min(time, latest)), 'editor.narrationHistory');
    },
    readAsDataUrl(blob) {
      return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
    },
    /** A data: URL as the file keeps sounds ("data:audio/webm;base64,…": no codecs part, the common types only); '' when it is not a sound we keep. */
    normalized(dataUrl) {
      const found = /^data:([^;,]+)(?:;[^,]*?)?;base64,(.*)$/s.exec(String(dataUrl));
      const type = found && this.ALLOWED[found[1].toLowerCase()];
      return type ? 'data:' + type + ';base64,' + found[2] : '';
    },

    /* ---- Keeping, deleting, importing ---- */
    /** Whether any slide, layout or reusable block still names the file (so it must stay in the ASSETS block). */
    stillUsed(name) {
      const attributes = ['data-narration', 'data-narration-captions', 'data-asset', 'data-asset-poster', 'data-asset-background'];
      const hit = element => attributes.some(attribute => element.getAttribute(attribute) === name);
      return Array.from(editor.model.querySelectorAll('[data-narration], [data-narration-captions], [data-asset], [data-asset-poster], [data-asset-background]')).some(hit) || blockAssetNamesOf(editor.model).has(name);
    },
    /** Runs `work(assets)` on the model as ONE undo step named by `labelKey`; files no slide names any more are dropped from the block. */
    change(labelKey, work) {
      editor.whenModelFree().then(free => {
        const scene = this.sceneNow();
        if (!scene) return;
        if (!free) { showToast(ui('editor.narrationBusy')); return; }
        const before = [scene.getAttribute('data-narration'), scene.getAttribute('data-narration-captions')];
        editor.nextLabel = ui(labelKey);
        try {
          editor.edit(() => {
            const assets = editor.modelAssets();
            work(assets, scene);
            before.forEach(name => { if (name && hasOwn(assets, name) && !this.stillUsed(name)) delete assets[name]; });
            writeAssetsOf(editor.model, assets);
          }, { node: scene });
        } finally { editor.nextLabel = null; }
        this.draw();
      });
    },
    /** The slide gets this sound (steps: the marked click times; none: they are cleared) and loses the old sound and captions. */
    keep(dataUrl, length, steps, labelKey) {
      this.stopPlayer();
      this.change(labelKey, (assets, scene) => {
        const hint = 'narration-' + scene.getAttribute('data-name');
        scene.removeAttribute('data-narration-captions');   // (the words belonged to the old sound)
        scene.setAttribute('data-narration', addAsset(assets, dataUrl, hint));
        scene.setAttribute('data-narration-length', String(length));
        if (steps.length) scene.setAttribute('data-narration-steps', steps.join(',')); else scene.removeAttribute('data-narration-steps');
      });
      this.note = '';
      showToast(ui('editor.narrationSaved', { length: this.secondsText(length) }));
    },
    /** Delete narration: the sound, its times and its captions leave the slide (one undo step). */
    remove() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute('data-narration')) return;
      this.stopPlayer();
      this.change('editor.narrationHistoryDelete', (assets, scene) => ['data-narration', 'data-narration-length', 'data-narration-steps', 'data-narration-captions', 'data-narration-media'].forEach(name => scene.removeAttribute(name)));
      this.note = '';
      showToast(ui('editor.narrationDeleted'));
    },
    /** Use an audio file instead of recording. */
    importFile() {
      if (!this.sceneNow() || this.state !== 'idle') return;
      editorCanvas.pickFile('audio/*', file => {
        if (!this.ALLOWED[String(file.type).toLowerCase()]) { showToast(ui('editor.narrationWrongFile')); return; }
        editorCanvas.readFile(file, async raw => {
          const dataUrl = this.normalized(raw);
          if (!dataUrl) { showToast(ui('editor.narrationWrongFile')); return; }
          const length = await this.measure(dataUrl);
          this.keep(dataUrl, length, [], 'editor.narrationHistoryImport');
        }, { kind: 'none' });
      });
    },
    /** The length of a sound in seconds, to a tenth (0: not known). */
    measure(dataUrl) {
      return new Promise(resolve => {
        const audio = new Audio();
        let done = false;
        const finish = value => { if (done) return; done = true; audio.removeAttribute('src'); resolve(Number.isFinite(value) && value > 0 ? Math.round(value * 10) / 10 : 0); };
        audio.preload = 'metadata';
        audio.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(audio.duration)) finish(audio.duration);
          else { audio.addEventListener('timeupdate', () => finish(audio.duration), { once: true }); audio.currentTime = 1e7; }   // (a recording without a length in its header: moving to the end tells it)
        });
        audio.addEventListener('error', () => finish(0));
        setTimeout(() => finish(0), 5000);
        audio.src = dataUrl;
      });
    },

    /* ---- Captions ---- */
    addCaptions() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute('data-narration')) return;
      editorCanvas.pickFile('.vtt,.srt,text/vtt,text/plain', file => {
        if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.narrationCaptionsBad')); return; }
        file.text().then(text => {
          const cues = mediaCaptions.parse(text);
          if (!cues.length) { showToast(ui('editor.narrationCaptionsBad')); return; }
          this.change('editor.narrationHistoryCaptions', (assets, scene) => {
            scene.setAttribute('data-narration-captions', addAsset(assets, mediaCaptions.dataUrlOf(mediaCaptions.toVtt(cues)), 'narration-' + scene.getAttribute('data-name') + '-captions'));
          });
        }).catch(() => showToast(ui('editor.narrationCaptionsBad')));
      });
    },
    removeCaptions() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute('data-narration-captions')) return;
      this.change('editor.narrationHistoryCaptions', (assets, scene) => scene.removeAttribute('data-narration-captions'));
    },

    /* ---- Preview ---- */
    togglePlay() {
      if (this.player && !this.player.paused) { this.player.pause(); this.draw(); return; }
      const scene = this.sceneNow(), name = scene && scene.getAttribute('data-narration');
      const url = name ? editor.modelAssets()[name] : '';
      if (!url) return;
      if (!this.player) {
        this.player = new Audio();
        this.player.addEventListener('ended', () => this.draw());
        this.player.addEventListener('pause', () => this.draw());
        this.player.src = url;
      }
      const started = this.player.play();
      if (started && started.catch) started.catch(() => {});
      this.draw();
    },
    stopPlayer() {
      if (!this.player) return;
      this.player.pause();
      this.player.removeAttribute('src');
      this.player = null;
    },

    /** A narrated copy (no notes): a slide that has a narration but no captions keeps its speaker notes as data-transcript, one line each
        ("@2 " in front: the line belongs to click step 2), so the Transcript panel has words for it (round 28B). */
    bakeTranscripts(copy) {
      copy.querySelectorAll('section.scene[data-narration]:not([data-narration-captions])').forEach(scene => {
        const lines = Array.from(scene.querySelectorAll('aside.speaker-notes p, aside.speaker-notes li')).map(item => {
          const text = item.textContent.replace(/\s+/g, ' ').trim(), step = parseInt(item.getAttribute('data-note-step'), 10) || 0;
          return text && step ? '@' + step + ' ' + text : text;
        }).filter(Boolean);
        if (lines.length) scene.setAttribute('data-transcript', lines.join('\n'));
      });
    },
    /* ---- The narrated copy and Play narrated from the editor ---- */
    /** True when some slide has a narration (the model: also what is not saved yet). */
    hasAny() { return editor.modelScenes().some(scene => scene.hasAttribute('data-narration')); },
    /** File › Save a narrated copy…: a view-only copy (no editor, presenter view or notes) that plays by itself after a Start click. */
    async exportCopy() {
      editorCanvas.finishTyping();
      if (!this.hasAny()) { showToast(ui('editor.narrationNoneAnywhere')); return; }
      const name = currentFileName().replace(/\.html?$/i, '') + '-narrated.html';
      // speaker notes are private: a slide without captions gets its notes as the transcript only when the author says yes
      const noteSlides = editor.modelScenes().filter(scene => scene.hasAttribute('data-narration') && !scene.hasAttribute('data-narration-captions') && scene.querySelector('aside.speaker-notes p, aside.speaker-notes li')).length;
      let notesTranscript = false;
      if (noteSlides) { const askedAt = Date.now(); notesTranscript = window.confirm(ui('editor.narrationNotesAsk', { count: noteSlides })) && Date.now() - askedAt >= 50; }   // (a blocked dialog answers at once: then no)
      await editor.writeNewFile(name, editor.serialize({ withoutEditor: true, withoutPresenter: true, withoutNotes: true, narrated: true, notesTranscript }));
    },
    /** File › Play narrated: the work as it is now in a new tab, from the slide on screen; the tab asks for a Start click first. */
    playInTab() {
      editorCanvas.finishTyping();
      if (!this.hasAny()) { showToast(ui('editor.narrationNoneAnywhere')); return; }
      const url = URL.createObjectURL(new Blob([editor.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + '#' + (editor.selected ? editor.selected.getAttribute('data-name') : '') + '?narrated=1', '_blank');
      showToast(ui(opened ? 'editor.playOpened' : 'toast.popupBlockedTab'));
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };

  /* ---- Branching lessons in the editor (round 33B) ----
     An answer of a quiz has "After this answer, show" in the Element tab (data-branch on the answer: a slide of extra help); the slide that ends
     the extra help has "When this extra-help slide is done" in the Slide tab (data-rejoin). Preview every route (editorLessonRoutes) lists
     every path through the lesson, by answer, with the slides and the time, and plays one in a new tab. Each choice is one undo step. */
  const editorLesson = {
    /** The options of "After this answer, show": every other slide (backup and skipped ones say so), the answer's own choice selected. */
    branchOptionsHtml(answer) {
      const current = answer.getAttribute('data-branch') || '', home = answer.closest('section.scene');
      const option = (value, label) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const slides = editor.modelScenes().filter(scene => scene !== home);
      const lines = slides.map(scene => {
        const title = lessonPaths.titleOf(scene);
        return option(lessonPaths.nameOf(scene), scene.hasAttribute('data-backup') ? ui('editor.lessonBranchBackup', { title }) : scene.hasAttribute('data-skip') ? ui('editor.lessonBranchSkipped', { title }) : ui('editor.lessonBranchNormal', { title }));
      });
      if (current && !slides.some(scene => lessonPaths.nameOf(scene) === current)) lines.push(option(current, current));   // (a slide that is gone stays visible, to be changed)
      return option('', ui('editor.lessonBranchNone')) + lines.join('');
    },
    /** The Slide tab's "When this extra-help slide is done": only on a backup or skipped slide, on one with the mark, or on one an answer sends to. */
    slideFieldHtml(scene) {
      const name = lessonPaths.nameOf(scene), slides = editor.modelScenes();
      const sent = slides.some(other => Array.from(other.querySelectorAll('.quiz-answers > [data-branch]')).some(card => card.getAttribute('data-branch') === name));
      if (!(sent || scene.hasAttribute('data-rejoin') || scene.hasAttribute('data-backup') || scene.hasAttribute('data-skip'))) return '';
      const current = scene.hasAttribute('data-rejoin') ? scene.getAttribute('data-rejoin') : '-';   // ('-': no mark; '': back after the quiz; else a slide's name)
      const option = (value, label) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const choices = option('-', ui('editor.lessonRejoinNone')) + option('', ui('editor.lessonRejoinAfter')) +
        slides.filter(other => other !== scene).map(other => option(lessonPaths.nameOf(other), ui('editor.lessonRejoinAt', { title: lessonPaths.titleOf(other) }))).join('');
      return editor.field('editor.lessonRejoin', '<select data-slide-field="rejoin">' + choices + '</select>', ui('editor.lessonRejoinNote'));
    },
    /** Writes the Slide tab's choice: '-' removes the mark, '' goes back after the quiz, a name goes on at that slide. */
    assignRejoin(scene, value) {
      editor.nextLabel = ui('editor.lessonRejoinHistory');
      try { editor.edit(() => { if (value === '-') scene.removeAttribute('data-rejoin'); else scene.setAttribute('data-rejoin', value); }, { node: scene }); } finally { editor.nextLabel = null; }
    },
  };

  /* ---- Preview every route (round 33B): the window of every path through a branching lesson ---- */
  const editorLessonRoutes = {
    routes: [],   // the routes of the open window

    /** Slide › Preview every route…: the window with every route, by answer, with its slides and its time. */
    open() {
      editorCanvas.finishTyping();
      const slides = editor.modelScenes();
      if (!slides.length) { showToast(ui('editor.routesNoSlides')); return; }
      const { list, mainCount } = lessonPaths.ordered(slides);
      const { routes, dropped } = lessonPaths.routes(list, mainCount);
      const titles = new Map(list.map(scene => [lessonPaths.nameOf(scene), lessonPaths.titleOf(scene)]));
      const extra = new Set(Array.from(lessonPaths.infoOf(list).remedial, at => lessonPaths.nameOf(list[at])));
      this.routes = routes;
      const dialog = editor.openDialog(ui('editor.routesTitle'), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const box = document.createElement('div');
      box.className = 'lesson-routes';
      grid.appendChild(box);
      const add = (parent, tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; parent.appendChild(node); return node; };
      add(box, 'p', 'editor-note', ui('editor.routesIntro'));
      lessonPaths.problemsOf(list).forEach(problem => add(box, 'p', 'editor-note is-tip', ui(problem.kind === 'normal' ? 'editor.routesIgnoredBranch' : 'editor.routesIgnoredRejoin', { quiz: titles.get(lessonPaths.nameOf(list[problem.quiz])), name: titles.get(problem.name) || problem.name })));   // (answers the lesson ignores: flagged)
      if (routes.length === 1 && !routes[0].picks.length) add(box, 'p', 'editor-note is-tip', ui('editor.routesNoBranch'));
      const short = text => (text.length > 40 ? text.slice(0, 39) + '…' : text);
      const list2 = add(box, 'ol');
      routes.forEach((route, at) => {
        const button = add(add(list2, 'li'), 'button', 'lesson-route');
        button.type = 'button';
        button.dataset.route = String(at);
        button.title = ui('editor.routesPlay');
        const head = add(button, 'span', 'lesson-route-head');
        add(head, 'b', '', ui('editor.routesRoute', { number: at + 1 }));
        add(head, 'small', '', formatMinutesSeconds(route.seconds) + ' · ' + ui('editor.routesSlides', { count: route.names.length }));
        if (route.picks.length) {
          const answers = route.picks.map(pick => {
            const quiz = narratedLesson.quizOf(list[pick.quiz]);
            return ui('editor.routesAnswers', { quiz: titles.get(lessonPaths.nameOf(list[pick.quiz])), answers: pick.cards.map(index => short(narratedLesson.answerText(quiz.cards[index]))).join(' / ') });
          });
          add(button, 'span', 'lesson-route-answers', answers.join(' · '));
        }
        const chain = add(button, 'span', 'lesson-route-slides');
        route.names.forEach((name, index) => {
          if (index) chain.appendChild(document.createTextNode(' → '));
          const label = titles.get(name) || name;
          if (extra.has(name)) add(chain, 'b', '', label); else chain.appendChild(document.createTextNode(label));
        });
      });
      if (dropped) add(box, 'p', 'editor-note', ui('editor.routesMore', { count: dropped }));
      add(box, 'p', 'editor-note', ui('editor.routesTimeNote'));
      box.addEventListener('click', event => {
        const target = event.target.closest('[data-route]');
        if (target) this.play(this.routes[Number(target.dataset.route)]);
      });
    },
    /** Plays one route: the work as it is now in a new tab, whose slides follow the route (the tab asks for a Start click first). */
    play(route) {
      if (!route) return;
      editorCanvas.finishTyping();
      const url = URL.createObjectURL(new Blob([editor.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + '#' + encodeURIComponent(route.names[0]) + '?narrated=1&lessonroute=' + route.names.map(encodeURIComponent).join(','), '_blank');
      showToast(ui(opened ? 'editor.routesOpened' : 'toast.popupBlockedTab'));
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };

  /* ---- Pictures and media › Make smaller… (round 23B) ----
     Large PNG, JPEG and WebP pictures (over 300 KB in the file) that a slide, the logo or a layout uses can be saved at a
     smaller size: a largest width (1920, 2560 or as it is), a quality and a format (WebP, or JPEG with a picture that has see-through
     parts kept as PNG). The window shows each picture's size before and after and the total saving as the choices change;
     a picture that would not get smaller stays. Make smaller re-encodes through a canvas and writes the new files as ONE
     undo step. SVG, animated pictures (GIF, animated PNG or WebP), video and sound are never touched. */
  const mediaShrink = {
    MIN_SIZE: 300 * 1024,
    options: { width: 1920, quality: 80, format: 'webp' },   // the choices (width 0: keep the size)
    results: new Map(),   // picture name -> what the choices make of it: { after, from, to } | { stays } | { animated } | { failed }
    round: 0,             // counts the times the choices changed, so an old calculation stops
    list: [],             // the pictures of the open view: [{ name, size }]
    source: {},           // their files as they are now: name -> data URL

    /** The pictures that may be made smaller: [{ name, size }] biggest first (PNG, JPEG or WebP over 300 KB, in use). `known`: a scan the caller has. */
    candidates(known) {
      const { assets, uses } = known || mediaInventory.scan();
      return Object.keys(assets).filter(name => /^data:image\/(png|jpeg|jpg|webp)[;,]/i.test(assets[name]) && String(assets[name]).length > this.MIN_SIZE && uses.has(name) && !mediaInventory.isUnused(uses.get(name)))
        .map(name => ({ name, size: String(assets[name]).length })).sort((a, b) => b.size - a.size);
    },
    mimeOf(dataUrl) { return ((/^data:(image\/[a-z0-9.+-]+)/i.exec(dataUrl) || [])[1] || '').toLowerCase().replace('image/jpg', 'image/jpeg'); },
    /** True for an animated PNG (an acTL chunk before the first IDAT, found by walking the whole file's chunks) or an animated WebP (an ANIM or ANMF chunk, or the animation flag). */
    isAnimated(bytes, mime) {
      const name = at => String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]);
      if (mime === 'image/png') {
        let at = 8;   // (after the 8 signature bytes: chunks of length, name, data and checksum)
        while (at + 8 <= bytes.length) {
          const type = name(at + 4);
          if (type === 'acTL') return true;
          if (type === 'IDAT' || type === 'IEND') return false;
          at += 12 + ((bytes[at] << 24 | bytes[at + 1] << 16 | bytes[at + 2] << 8 | bytes[at + 3]) >>> 0);
        }
        return false;
      }
      if (mime === 'image/webp') {
        if (bytes.length > 20 && name(12) === 'VP8X' && (bytes[20] & 2) !== 0) return true;
        let at = 12;   // (after RIFF, the size and WEBP: chunks of a name, a little-endian size and data padded to an even length)
        while (at + 8 <= bytes.length) {
          const type = name(at);
          if (type === 'ANIM' || type === 'ANMF') return true;
          const size = (bytes[at + 4] | bytes[at + 5] << 8 | bytes[at + 6] << 16 | bytes[at + 7] << 24) >>> 0;
          const next = at + 8 + size + (size % 2);   // (plain arithmetic: a bit operation would overflow on a corrupt size)
          if (!(next > at) || next >= bytes.length) break;
          at = next;
        }
      }
      return false;
    },
    /** True when a drawn picture has a see-through pixel (every pixel's alpha is looked at, so a thin edge is found too). */
    hasTransparency(canvas) {
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      for (let at = 3; at < data.length; at += 4) if (data[at] < 255) return true;
      return false;
    },
    /** The picture made with the choices: { after (a data URL), from, to } or { animated } or { failed } (this browser cannot write that format). */
    async encode(dataUrl, options) {
      const blob = await (await fetch(dataUrl)).blob();
      const mime = this.mimeOf(dataUrl);
      if (this.isAnimated(new Uint8Array(await blob.arrayBuffer()), mime)) return { animated: true };
      let picture = null;
      try { picture = await createImageBitmap(blob); } catch (error) { picture = new Image(); picture.src = dataUrl; await picture.decode(); }
      const from = { w: picture.width, h: picture.height };
      const scale = options.width ? Math.min(1, options.width / from.w) : 1;
      const to = { w: Math.max(1, Math.round(from.w * scale)), h: Math.max(1, Math.round(from.h * scale)) };
      const canvas = document.createElement('canvas');
      canvas.width = to.w; canvas.height = to.h;
      canvas.getContext('2d').drawImage(picture, 0, 0, to.w, to.h);
      if (picture.close) picture.close();
      let type = options.format === 'webp' ? 'image/webp' : 'image/jpeg';
      if (type === 'image/jpeg' && mime !== 'image/jpeg' && this.hasTransparency(canvas)) type = 'image/png';   // (see-through parts need PNG or WebP)
      const out = await new Promise(resolve => canvas.toBlob(resolve, type, options.quality / 100));
      if (!out || out.type !== type) return { failed: true };
      const after = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(out); });
      return { after, from, to };
    },

    /** Opens the window's second view (the list of pictures with the choices); Back returns to the list of files. */
    open() {
      this.results = new Map();
      this.list = this.candidates();
      const assets = editor.modelAssets();
      this.source = Object.fromEntries(this.list.map(item => [item.name, assets[item.name]]));
      this.drawView();
      this.calculate();
    },
    drawView() {
      const list = this.list, choice = this.options;
      const widthOption = (value, key) => '<option value="' + value + '"' + (choice.width === value ? ' selected' : '') + '>' + escapeHtml(ui(key)) + '</option>';
      mediaInventory.grid.innerHTML = '<div class="media-box media-shrink-box"><p class="editor-note is-tip">' + escapeHtml(ui('media.shrinkNote')) + '</p>' +
        '<div class="media-shrink-options">' +
        '<label><span>' + escapeHtml(ui('media.shrinkWidth')) + '</span><select data-shrink="width">' + widthOption(1920, 'media.shrinkWidth1920') + widthOption(2560, 'media.shrinkWidth2560') + widthOption(0, 'media.shrinkWidthKeep') + '</select></label>' +
        '<label><span>' + escapeHtml(ui('media.shrinkQuality')) + ': <b class="shrink-quality-value">' + choice.quality + '</b></span><input type="range" min="40" max="95" step="5" value="' + choice.quality + '" data-shrink="quality"></label>' +
        '<label><span>' + escapeHtml(ui('media.shrinkFormat')) + '</span><select data-shrink="format"><option value="webp"' + (choice.format === 'webp' ? ' selected' : '') + '>' + escapeHtml(ui('media.shrinkFormatWebp')) + '</option><option value="jpeg"' + (choice.format === 'jpeg' ? ' selected' : '') + '>' + escapeHtml(ui('media.shrinkFormatJpeg')) + '</option></select></label></div>' +
        (list.length ? '<p class="media-shrink-total" role="status" aria-live="polite"></p><ul class="media-shrink-list">' + list.map(item => '<li data-name="' + escapeHtml(item.name) + '"><b class="media-name">' + escapeHtml(item.name) + '</b><span class="shrink-size"></span><small class="shrink-detail"></small></li>').join('') + '</ul>' : '<p class="editor-note">' + escapeHtml(ui('media.shrinkNone')) + '</p>') +
        '<div class="editor-buttons"><button type="button" class="shrink-apply" disabled>' + escapeHtml(ui('media.shrinkApply')) + '</button><button type="button" class="shrink-back">' + escapeHtml(ui('media.shrinkBack')) + '</button></div></div>';
      const box = mediaInventory.grid.querySelector('.media-shrink-box');
      box.addEventListener('click', event => {
        if (event.target.closest('.shrink-back')) mediaInventory.render();
        else if (event.target.closest('.shrink-apply')) this.apply();
      });
      box.addEventListener('input', event => { if (event.target.dataset.shrink === 'quality') box.querySelector('.shrink-quality-value').textContent = event.target.value; });
      box.addEventListener('change', event => {
        const field = event.target.dataset.shrink;
        if (!field) return;
        this.options[field] = field === 'format' ? event.target.value : Number(event.target.value);
        this.results = new Map();
        this.calculate();
      });
      this.paint();
    },
    /** Works out every picture with the choices, one after the other, drawing each result as it arrives. */
    async calculate() {
      const round = ++this.round;
      this.paint();
      for (const item of this.list) {
        if (round !== this.round || !mediaInventory.isShown() || !mediaInventory.grid.querySelector('.media-shrink-box')) return;   // (the choices changed, or the window moved on)
        let result;
        try { result = await this.encode(this.source[item.name], this.options); } catch (error) { result = { failed: true }; }
        if (result.after && result.after.length >= item.size * 0.95) result = { stays: true, from: result.from, to: result.to };   // (under 5% saved: not worth a new file)
        if (round !== this.round) return;
        this.results.set(item.name, result);
        this.paint();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    },
    /** The window's lines from what is known so far: each picture's sizes, the total saving, the button. */
    paint() {
      const box = mediaInventory.grid && mediaInventory.grid.querySelector('.media-shrink-box');
      if (!box) return;
      const list = this.list, kb = size => mediaInventory.megabytes(size);
      let before = 0, after = 0, count = 0, waiting = 0;
      list.forEach(item => {
        const row = box.querySelector('li[data-name="' + CSS.escape(item.name) + '"]');
        const result = this.results.get(item.name);
        if (!row) return;
        const size = row.querySelector('.shrink-size'), detail = row.querySelector('.shrink-detail');
        size.className = 'shrink-size';
        detail.textContent = '';
        if (!result) { size.textContent = kb(item.size) + ' …'; waiting++; return; }
        if (result.after) {
          const gain = Math.round((1 - result.after.length / item.size) * 100);
          size.textContent = ui('media.shrinkRowGain', { before: kb(item.size), after: kb(result.after.length), percent: gain });
          size.classList.add('is-gain');
          detail.textContent = ui('media.shrinkDimensions', { from: result.from.w + '×' + result.from.h, to: result.to.w + '×' + result.to.h });
          before += item.size; after += result.after.length; count++;
        } else size.textContent = ui(result.animated ? 'media.shrinkRowAnimated' : result.failed ? 'media.shrinkRowFailed' : 'media.shrinkRowStays', { before: kb(item.size) });
      });
      const total = box.querySelector('.media-shrink-total');
      if (total) total.textContent = waiting ? ui('media.shrinkWorking') : count ? ui('media.shrinkTotal', { size: kb(before - after), percent: Math.round((1 - after / before) * 100), before: kb(before), after: kb(after) }) : ui('media.shrinkNoGain');
      box.querySelector('.shrink-apply').disabled = !!waiting || !count;
    },
    /** Writes the new files (every picture that got smaller) as ONE undo step; the window goes back to its list. */
    apply() {
      const known = mediaInventory.scan();
      const done = Array.from(this.results.entries()).filter(([name, result]) => result.after && known.uses.get(name) && hasOwn(known.assets, name));   // (only pictures the file still holds and uses)
      if (!done.length) { showToast(ui('media.shrinkNoGain')); return; }
      let saved = 0, replaced = 0;
      mediaInventory.change(ui('media.historyShrink'), () => {
        const { assets, uses } = mediaInventory.scan();
        done.forEach(([name, result]) => {
          const use = uses.get(name);
          if (!use || !hasOwn(assets, name)) return;
          replaced++;
          saved += String(assets[name]).length - result.after.length;
          if (this.mimeOf(assets[name]) === this.mimeOf(result.after) && !use.templates && !use.elsewhere) {
            assets[name] = result.after;   // the same name, the new data
            mediaInventory.repoint(name, name);
          } else {
            const newName = addAsset(assets, result.after, name.replace(/^img\//, '').replace(/\.[^.]+$/, ''));
            mediaInventory.repoint(name, newName);
            if (!use.templates && !use.elsewhere) delete assets[name];
          }
        });
        writeAssetsOf(editor.model, assets);
      });
      showToast(ui('media.shrunk', { count: replaced, size: mediaInventory.megabytes(saved) }));
    },
  };

  /* ---- A file chosen while a Save runs ----
     A picture or video that finishes loading while a Save writes is not lost when that Save reloads the page: it is kept in
     this tab's session storage (it survives the reload, and only this tab sees it) and put where it was meant after the reload
     (editorCanvas.replayImport), one undo step. A file too big for the storage is only named: the person chooses it again. */
  const editorHeldImports = {
    key() { return DECK_ID + '-editor.heldImports'; },
    list() { try { const list = parseJsonOr(sessionStorage.getItem(this.key()), []); return Array.isArray(list) ? list : []; } catch (e) { return []; } },
    /** Keeps a finished file for after the reload (`replay` says where it goes; without it, or when it does not fit, only its name). */
    hold(replay, fileName, dataUrl) {
      const list = this.list();
      const save = entry => { try { sessionStorage.setItem(this.key(), JSON.stringify(list.concat([entry]))); return true; } catch (e) { return false; } };
      if (replay && save(Object.assign({}, replay, { fileName, dataUrl }))) return;
      save({ fileName, lost: true });   // (too big for the storage: only the name is kept, to ask for it again)
    },
    /** After the reload: puts the held files in place (when `apply`), and gives the sentence to add to the Saved message ('' for none). */
    afterReload(apply) {
      const list = this.list();
      try { sessionStorage.removeItem(this.key()); } catch (e) { /* no session storage */ }
      const kept = [], again = [];
      list.forEach(entry => {
        const done = apply && !entry.lost && runSafely('file chosen while saving', () => editorCanvas.replayImport(entry), false);
        (done ? kept : again).push(entry.fileName || '');
      });
      return [kept.length ? ui('editor.importKept', { names: kept.join(', ') }) : '', again.length ? ui('editor.importPickAgain', { names: again.join(', ') }) : ''].filter(Boolean).join(' ');
    },
  };
