//@ Section 17: editorVersions (File > Earlier versions: keep, pin, compare).
//@ uses: editor, stage, showToast, deck, scenes, idbRun, runSafely, editorCanvas (from 17-editor-core, 02-state, 03-helpers, 18-editor-canvas, 13-settings, 15-images)
//@ where: editor-only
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
      let timer;
      const giveUp = new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('no answer')), CONFIG.editor.storageWaitMs); });   // (a database that never answers)
      return Promise.race([openIdb('deck-versions', 1, { meta: { keyPath: 'id' }, data: undefined }), giveUp]).finally(() => clearTimeout(timer));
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
        const write = () => idbRun(database, ['meta', 'data'], 'readwrite', (metaStore, dataStore) => { metaStore.put(meta); dataStore.put(packed.bytes, meta.id); });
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
      const all = await idbRun(database, ['meta', 'data'], 'readonly', metaStore => metaStore.getAll());
      const saves = (all || []).filter(meta => meta.kind === 'save' && !meta.pin).sort((a, b) => a.at - b.at);   // (a kept version, Keep this version, never goes)
      const opened = (all || []).filter(meta => meta.kind === 'opened' && !meta.pin).sort((a, b) => a.at - b.at);   // (one per copy opened: the newest five stay)
      const surplus = saves.slice(0, Math.max(0, saves.length - (this.keepSaves - spare))).concat(opened.slice(0, Math.max(0, opened.length - 5)));
      if (!surplus.length) return;
      // a save that goes leaves a small mark of its place in the line ('gone': no text), so a kept version further back still belongs to it
      await idbRun(database, ['meta', 'data'], 'readwrite', (metaStore, dataStore) => surplus.forEach(meta => {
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
        await idbRun(database, ['meta', 'data'], 'readwrite', metaStore => metaStore.put(updated));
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
      assetRefsOf(scene).forEach(ref => pictures.add(ref.name));
      [scene, ...scene.querySelectorAll('[data-animation]')].forEach(node => { if (node.getAttribute('data-animation')) animations.add(node.getAttribute('data-animation')); });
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
      const other = this.comparing.other, block = other.getElementById('deckAnimations');
      editor.takeFilesAlong([scene], this.comparing.assets, parseJsonOr(block && block.textContent, {}) || {});
      scene.querySelectorAll('[id]').forEach(node => {
        const taken = editor.model.getElementById(node.id);
        if (taken && !(current && current.contains(taken))) node.removeAttribute('id');   // (ids stay unique)
      });
      const names = new Set(editor.modelScenes().map(slide => slide.getAttribute('data-name')).concat([scene.getAttribute('data-name')]));
      remapSlideRefs([scene], target => names.has(target) ? target : '');
      runSafely('data tables', () => editorTables.bringAlong([scene], other));   // its data tables and reusable blocks (round 19B)
    },
  };

