//@ Section 15: swap an image without code; assetRefsOf, the one walk over file references.
//@ uses: dataBlocks, salvageJsonLines, assetUrl, root, escapeHtml, stage, presenter, deckAssets, hasOwn, showToast, fileSlug, djb2, narrationLanguagesOf, hasEditor, editor, ui (from 01b-data-blocks, 02-state, 03-helpers, 10-timer, 03c-interface, 04b-languages, 17-editor-core-editor)
//@ where: shared
  /* ===========================================================================
     15. IMAGES: SWAP AN IMAGE WITHOUT CODE
     In the presenter view, drop an image file onto an image of the large slide,
     or use the Images tab of the Texts drawer (T): Replace… picks a file, ↺
     brings the original back. The new image shows at once in both windows.
     The images are kept in this browser (IndexedDB: room for large images,
     unlike localStorage); "Save a copy" writes them into the new file.
     Like a changed text, a swapped image remembers which image it replaced:
     after the HTML gets another image there, the old swap is ignored.
     Images found: the logo, then every <img> inside a slide, in HTML order
     ("logo#image", "numbers#image1", ...).
     =========================================================================== */

  /* ---- The ASSETS block of a saved file: { "img/logo.png": "data:image/png;base64,..." } ----
     Used by "Save a copy" and the editor (section 17) to put new images in the copy. */
  /** The pictures of the ASSETS block of a document: { path: data URL } ({} when there is none; dataBlocks parses megabytes once, not on every redraw). */
  function readAssetsOf(documentNode) {
    return Object.assign({}, dataBlocks.read('deckAssets', {}, documentNode));   // (a copy: callers add and drop files)
  }

  /** The block's text for these files: one file per line, so the rest of the file stays easy to read. A file that did not
      change since the last time keeps its line (a video is not written out again on every draft). */
  const assetLines = new Map();   // file name -> { value, line }
  /** The ASSETS block's text for `assets`, one line per picture (unchanged lines kept as they were). */
  function assetsBlockText(assets) {
    const lines = Object.keys(assets).map(path => {
      let kept = assetLines.get(path);
      if (!kept || kept.value !== assets[path]) {
        kept = { value: assets[path], line: ('  ' + JSON.stringify(path) + ': ' + JSON.stringify(assets[path])).replace(/</g, '\\u003c') };   // (never closes the <script> by accident)
        assetLines.set(path, kept);
      }
      return kept.line;
    });
    assetLines.forEach((kept, path) => { if (!hasOwn(assets, path)) assetLines.delete(path); });
    return '\n' + (lines.length ? '{\n' + lines.join(',\n') + '\n}' : '{}') + '\n';
  }

  /** Writes the block back. */
  function writeAssetsOf(documentNode, assets) {
    const block = documentNode.getElementById('deckAssets');
    if (block) block.textContent = assetsBlockText(assets);
  }

  /** Adds a file (a data: URL) to `assets` under a free name like "img/edited-1.png"; returns that name. */
  function addAsset(assets, dataUrl, nameHint) {
    const same = Object.keys(assets).find(key => assets[key] === dataUrl);   // (the same picture twice: one entry)
    if (same) return same;
    const extension = ((dataUrl.match(/^data:[a-z]+\/([a-z0-9.+-]+)/i) || [])[1] || 'bin').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    const base = 'img/' + fileSlug(nameHint || 'edited');
    let name = base + '.' + extension;
    for (let n = 2; hasOwn(assets, name) && assets[name] !== dataUrl; n++) name = base + '-' + n + '.' + extension;
    assets[name] = dataUrl;
    return name;
  }

  /** The attributes that name a file of the ASSETS block (the last three: a slide's narration, its captions and its background clip). */
  const ASSET_ATTRIBUTES = ['data-asset', 'data-asset-poster', 'data-asset-background', 'data-narration', 'data-narration-captions', 'data-background-video'];
  const ASSET_SELECTOR = ASSET_ATTRIBUTES.map(name => '[' + name + ']').join(', ') + ', section.scene';   // (a slide: also its narration in other languages)

  /** Every reference to a file of the ASSETS block in `root` (an element and what is inside it, or a whole document), as
      [{ name, attribute, element, where }]. The ONE walk that pruning, the media count, the checklist, the inventory and the
      editor's file operations share. A document also counts its layouts (where: 'template'), the masters of its reusable blocks
      ('block') and the recordings kept in it ('recording'); those two have no element. */
  function assetRefsOf(root) {
    const refs = [];
    const add = (element, where) => {
      const names = ASSET_ATTRIBUTES.concat(narrationLanguagesOf(element).filter(item => item.part === 'data-narration' || item.part === 'data-narration-captions').map(item => item.name));
      names.forEach(attribute => {
        const name = element.getAttribute(attribute);
        if (name) refs.push({ name, attribute, element, where });
      });
    };
    const walk = (container, where) => container.querySelectorAll(ASSET_SELECTOR).forEach(element => add(element, where));
    if (root.getAttribute) add(root, 'slide');
    walk(root, 'slide');
    if (!root.getElementById) return refs;
    root.querySelectorAll('template').forEach(template => walk(template.content, 'template'));
    const data = dataBlocks.read('deckBlocks', {}, root);
    (data && Array.isArray(data.blocks) ? data.blocks : []).forEach(entry => {
      if (!entry || typeof entry.html !== 'string') return;
      const holder = root.createElement('template');
      holder.innerHTML = entry.html;
      walk(holder.content, 'block');
    });
    rehearsalAudio.keptNamesOf(root).forEach(name => refs.push({ name, attribute: 'recording', element: null, where: 'recording' }));
    return refs;
  }

  /** An ASSETS block that cannot be read, for a copy for others: a block of the files that can be read line by line and that `copy` uses. Nothing else of the damaged text goes along: it may hold a private recording. */
  function withoutUnusedFiles(text, copy) {
    const used = new Set(assetRefsOf(copy).map(ref => ref.name));
    return assetsBlockText(Object.fromEntries(Object.entries(salvageJsonLines(text)).filter(([name]) => used.has(name))));
  }
  /** Drops files from the block that nothing in the document refers to any more. When the masters of the reusable blocks cannot be read, what they use is not known:
      then only the files go that `source` (the document a copy is made from) used and the copy does not (a private recording, a slide left out), unless the masters' text names them. */
  function pruneAssetsOf(documentNode, assets, source) {
    const used = new Set(assetRefsOf(documentNode).map(ref => ref.name));
    if (!dataBlocks.readable('deckBlocks', documentNode)) {
      const words = dataBlocks.textOf('deckBlocks', documentNode), named = name => [name, escapeHtml(name), JSON.stringify(name).slice(1, -1)].some(form => words.includes(form));
      (source ? assetRefsOf(source) : []).forEach(({ name }) => { if (!used.has(name) && !named(name)) delete assets[name]; });
      return assets;
    }
    Object.keys(assets).forEach(path => { if (!used.has(path)) delete assets[path]; });
    return assets;
  }

  /** An ASSETS block that cannot be read is written back as `text`: a file it does not hold goes into the element, the block master or the recording that uses it, so a save keeps it. */
  function keepNewFilesOf(copy, assets, text) {
    const held = salvageJsonLines(text), isNew = name => hasOwn(assets, name) && held[name] !== assets[name];
    const put = ({ name, attribute, element }) => {
      if (!element || !isNew(name)) return;
      if (/--view-box/.test(element.getAttribute('style') || '')) { element.setAttribute(attribute, assets[name]); return; }   // (a cut-out picture: a browser without object-view-box writes its own src)
      if (attribute === 'data-asset') element.setAttribute('src', assets[name]);
      if (attribute === 'data-asset' && element.localName === 'track') return;   // (captions are found by data-asset; the file is read from src)
      if (attribute === 'data-asset-poster') element.setAttribute('poster', assets[name]);
      if (attribute === 'data-asset' || attribute === 'data-asset-poster') element.removeAttribute(attribute);
      else element.setAttribute(attribute, assets[name]);   // (a name that is not in the block is used as the address itself: assetUrl)
    };
    const refs = assetRefsOf(copy);
    refs.forEach(ref => { if (ref.where !== 'block') put(ref); });
    if (refs.some(ref => ref.where === 'block' && isNew(ref.name))) {
      const data = JSON.parse(JSON.stringify(dataBlocks.read('deckBlocks', {}, copy)));   // (a copy: the next save must still see the names to fill in)
      data.blocks.forEach(entry => {
        if (!entry || typeof entry.html !== 'string') return;
        const holder = copy.createElement('div');
        holder.innerHTML = entry.html;
        assetRefsOf(holder).forEach(put);
        entry.html = holder.innerHTML;
      });
      copy.getElementById('deckBlocks').textContent = '\n' + JSON.stringify(data, null, 1).replace(/</g, '\\u003c') + '\n';
    }
    if (refs.some(ref => ref.where === 'recording' && isNew(ref.name))) rehearsalAudio.putInto(copy, name => (isNew(name) ? assets[name] : name));
  }

  /** Which image an element shows in the file: its asset name and size (or its src), to notice a change. */
  function imageIdentityOf(element, assets) {
    const path = element.getAttribute('data-asset');
    if (path) return path + '|' + String(assetUrl(path, assets)).length;
    return element.getAttribute('src') || '';
  }

  /** The file a picture shows: its src, or (a slide not shown yet: slideFiles puts it in place later) the file its data-asset names. */
  function pictureFileOf(element) {
    return element.hasAttribute('data-asset') && !element.hasAttribute('src') ? String(assetUrl(element.getAttribute('data-asset'))) : element.getAttribute('src') || '';
  }

  /** Every swappable image of the given stage (in this page, or in the copy "Save a copy" builds). */
  function collectImageItems(stageElement, assets) {
    const items = [];
    const add = (key, slideName, element) => items.push({ key, slideName, element, original: imageIdentityOf(element, assets), restoreSrc: pictureFileOf(element) });
    const logo = stageElement.querySelector(':scope > .logo img');
    if (logo) add('logo#image', null, logo);
    stageElement.querySelectorAll('section.scene').forEach(scene => {
      scene.querySelectorAll('img').forEach((image, index) => add(scene.getAttribute('data-name') + '#image' + (index + 1), scene.getAttribute('data-name'), image));
    });
    return items;
  }

  /** A short fingerprint of an image source (its length and a hash), to notice that the HTML changed. */
  function fingerprintOf(text) {
    return text.length + ':' + djb2(text, 7).toString(36);   // (every 7th character is enough here)
  }

  /** Identify a swap action, including records from before revisions were stored. */
  function swapMark(record) { return record.revision || (djb2(record.dataUrl) + '|' + record.dataUrl.length + '|' + record.fileName); }

  /** A picture that got another file loses the credit of the old one (the text and the line under it). */
  function dropPictureCredit(image) {
    image.removeAttribute('data-credit');
    const block = image.closest('.has-credit');
    if (!block) return;
    block.querySelectorAll(':scope > .picture-credit').forEach(line => line.remove());
    block.classList.remove('has-credit');
  }

  const imageSwaps = {
    items: [],
    swapped: new Map(),    // key -> { original fingerprint, dataUrl, fileName } (also kept in IndexedDB)
    database: null,        // a promise of the IndexedDB database, or null where the browser blocks it

    collect() { this.items = collectImageItems(stage); },
    itemByKey(key) { return this.items.find(item => item.key === key); },

    loading: null,        // the start-up read of the swaps (a promise)
    unread: new Set(),    // keys whose swap could not be read
    /** Opens the browser database once (per deck id, like the other settings). */
    openDatabase() {
      if (this.database) return this.database;
      this.database = openIdb('deck-images', 1, { images: undefined });
      this.database.catch(() => { this.database = null; });   // blocked storage: swaps then last until the page closes; a passing failure is tried again
      return this.database;
    },
    /** A read or write in the database; resolves to undefined when the browser blocks it. */
    async useStore(mode, action, failed = mode === 'readwrite' ? false : undefined) {   // write: resolves to false when it could not be saved
      let timer;
      const giveUp = new Promise(resolve => { timer = setTimeout(() => resolve(failed), CONFIG.editor.storageWaitMs); });   // (a database that never answers)
      const work = (async () => {
        try {
          const database = await this.openDatabase();
          return await idbRun(database, 'images', mode, action);
        } catch (error) {
          return failed;
        }
      })();
      return Promise.race([work, giveUp]).finally(() => clearTimeout(timer));
    },

    /** A swap may follow the original picture or an earlier replacement saved by another tab. */
    matches(record, item, shown) {
      return record.original === fingerprintOf(item.original) ||
        (shown && Array.isArray(record.earlier) && record.earlier.length && record.earlier.includes(fingerprintOf(shown)));
    },
    /** At start-up and after another window changed one: shows the swapped images saved in this browser. */
    async loadSaved(onlyKey) {
      const keys = onlyKey ? [onlyKey] : this.items.map(item => item.key);
      for (const [at, key] of keys.entries()) {
        const item = this.itemByKey(key);
        if (!item) continue;
        const saved = await this.useStore('readonly', store => store.get(key), null);
        if (saved === null) { keys.slice(at).forEach(left => this.unread.add(left)); break; }   // (a database that fails or never answers: the rest stays unread, and in the database)
        this.unread.delete(key);
        if (saved && this.matches(saved, item, item.restoreSrc)) {
          this.swapped.set(key, saved);
          item.element.setAttribute('src', saved.dataUrl);
        } else if (onlyKey) {   // the other window put the original back
          this.swapped.delete(key);
          item.element.setAttribute('src', item.restoreSrc);
        }
      }
      if (keys.length) afterImagesChanged();
    },

    /** Replaces the image of `item` with an image file. */
    replace(item, file) {
      if (!file || !/^image\//.test(file.type)) { showToast(ui('toast.notAnImage')); return; }
      const reader = new FileReader();
      reader.onerror = () => showToast(ui('toast.notAnImage'));
      reader.onload = async () => {
        const probe = new Image();
        probe.src = reader.result;
        try { await probe.decode(); } catch (error) { showToast(ui('toast.notAnImage')); return; }   // (damaged, or a format this browser cannot show: the old picture stays)
        const resetKey = 'reset:' + item.key, original = fingerprintOf(item.original);
        // A draft may still contain the earlier replacement after the page reloads.
        const resetRecord = this.swapped.has(item.key) || item.resetPredecessors ? null
          : await this.useStore('readonly', store => store.get(resetKey));
        const before = this.swapped.get(item.key);   // (the editor's model may hold an earlier replacement: it is replaced too)
        const predecessors = resetRecord?.original === original && Array.isArray(resetRecord.earlier) ? resetRecord.earlier : [];
        const earlier = before ? (before.earlier || []).concat(fingerprintOf(before.dataUrl)) : item.resetPredecessors || predecessors;
        const revision = 'swap-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        const record = { original, earlier, dataUrl: reader.result, fileName: file.name, revision };
        this.swapped.set(item.key, record);
        item.element.setAttribute('src', record.dataUrl);
        const saved = await this.useStore('readwrite', store => {
          store.delete(resetKey);
          return store.put(record, item.key);
        });
        // saved: the other window reads it from the database; not saved: it gets the image in the message
        sendToPeer('image', saved === false ? { key: item.key, dataUrl: record.dataUrl, fileName: record.fileName, revision, earlier } : { key: item.key });
        afterImagesChanged();
        showToast(ui(saved === false ? 'toast.imageNotSaved' : 'toast.imageReplaced', { file: file.name }));
      };
      reader.readAsDataURL(file);
    },
    /** Message "image" from the other window: show what it did. */
    onPeerMessage(payload) {
      const key = String(payload.key || '');
      const item = this.itemByKey(key);
      if (!item) return;
      if (typeof payload.dataUrl === 'string' && payload.dataUrl.startsWith('data:image/')) {   // not saved in the database
        const earlier = Array.isArray(payload.earlier) ? payload.earlier : [];
        this.swapped.set(key, { original: fingerprintOf(item.original), dataUrl: payload.dataUrl, fileName: payload.fileName || '', revision: payload.revision, earlier });
        item.element.setAttribute('src', payload.dataUrl);
        afterImagesChanged();
        return;
      }
      this.loadSaved(key);
    },
    /** Back to the image of the file. */
    async reset(item) {
      // the editor may hold the replacement already, with no original kept: the reset is for this screen only, so it says so
      const before = this.swapped.get(item.key);
      const held = before && hasEditor() && !!(editor.applied && hasOwn(editor.applied.swaps, item.key));
      if (before && before.dataUrl) item.resetPredecessors = (before.earlier || []).concat(fingerprintOf(before.dataUrl));
      this.swapped.delete(item.key);
      item.element.setAttribute('src', item.restoreSrc);
      await this.useStore('readwrite', store => {
        if (before && before.dataUrl) {
          store.put({ original: fingerprintOf(item.original), earlier: item.resetPredecessors }, 'reset:' + item.key);
        }
        return store.delete(item.key);
      });
      sendToPeer('image', { key: item.key });
      afterImagesChanged();
      if (held) showToast(ui('toast.imageResetHeld'));
    },
    /** Retire swaps saved in the file or already taken by the editor, including edits undone before Save. */
    async clearStore(taken = {}) {
      await this.loading;
      const savedStage = originalTree.querySelector('#stage');
      if (!savedStage) return;
      const written = new Map();
      collectImageItems(savedStage, deckAssets).forEach(({ key, element }) => {
        if (this.unread.has(key)) return;
        const path = element.getAttribute('data-asset');
        const url = path ? assetUrl(path, deckAssets) : element.getAttribute('src');
        if (url) written.set(key, url);
      });
      const keys = new Set(written.keys());
      for (const key of Object.keys(taken)) if (!this.unread.has(key)) keys.add(key);
      if (!keys.size) return;
      const retired = (key, record) => record && ((written.has(key) && record.dataUrl === written.get(key)) ||
        (hasOwn(taken, key) && swapMark(record) === taken[key]));
      await this.useStore('readwrite', store => {
        keys.forEach(key => {
          const request = store.get(key);   // (another tab may have replaced this picture since loadSaved)
          request.onsuccess = () => { if (retired(key, request.result)) store.delete(key); };
        });
      });
      let changed = false;
      keys.forEach(key => {
        const record = this.swapped.get(key);
        if (!retired(key, record)) return;
        this.swapped.delete(key);
        if (record.dataUrl === written.get(key)) return;
        const item = this.itemByKey(key);
        if (item) { item.element.setAttribute('src', item.restoreSrc); changed = true; }
      });
      if (changed) afterImagesChanged();
    },
    /** Puts back the original of every swapped picture. */
    async resetAll() {
      const keys = Array.from(this.swapped.keys());
      for (const key of keys) {
        const item = this.itemByKey(key);
        if (item) await this.reset(item);
      }
    },
    /** "Save a copy": the swapped images written into the copy. */
    writeInto(copyDocument, onlyKeys) {   // onlyKeys: just these images (the editor takes each change once)
      const copyStage = copyDocument.getElementById('stage');
      if (!copyStage || !this.swapped.size) return [];
      const assets = readAssetsOf(copyDocument);
      const written = this.putInto(copyStage, assets, onlyKeys);
      writeAssetsOf(copyDocument, pruneAssetsOf(copyDocument, assets));
      return written;
    },
    /** Names the swapped images in the slides of `copyStage` and adds their files to `assets`. */
    putInto(copyStage, assets, onlyKeys) {   // the keys whose swap went in
      const written = [];
      collectImageItems(copyStage, assets).forEach(item => {
        if (onlyKeys && !onlyKeys.includes(item.key)) return;
        const record = this.swapped.get(item.key);
        if (!record) return;
        const path = item.element.getAttribute('data-asset'), shown = path ? assets[path] : item.element.getAttribute('src');
        if (!this.matches(record, item, shown)) return;
        dropPictureCredit(item.element);
        // the new image goes into the ASSETS block; the slide only names it
        item.element.setAttribute('data-asset', addAsset(assets, record.dataUrl, item.key.replace('#', '-')));
        item.element.removeAttribute('src');
        written.push(item.key);
      });
      return written;
    },

    /* ---- Drag and drop on the large slide of the presenter view ---- */
    setUpDropping(panel) {
      // a file dropped anywhere else never replaces the presentation with that file
      if (!this.windowGuarded) {
        this.windowGuarded = true;
        const hasFiles = event => event.dataTransfer && Array.from(event.dataTransfer.types || []).includes('Files');
        ['dragover', 'drop'].forEach(type => window.addEventListener(type, event => { if (hasFiles(event)) event.preventDefault(); }));
      }
      const main = panel.querySelector('.presenter-main');
      const imageUnder = event => {
        const image = event.target.closest && event.target.closest('img');
        return image && stage.contains(image) ? this.items.find(item => item.element === image) : null;
      };
      let marked = null;
      const mark = item => {
        if (marked && marked !== item) marked.element.classList.remove('is-drop-target');
        marked = item;
        if (item) item.element.classList.add('is-drop-target');
      };
      main.addEventListener('dragover', event => {
        const item = imageUnder(event);
        mark(item);
        if (item) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; }
      });
      main.addEventListener('dragleave', () => mark(null));
      main.addEventListener('drop', event => {
        const item = imageUnder(event);
        mark(null);
        if (!item) return;
        event.preventDefault();
        this.replace(item, event.dataTransfer.files[0]);
      });
    },

    /* ---- The Images tab of the Texts drawer ---- */
    rowsHtml(search) {
      return this.items.map((item, index) => {
        const scene = scenes.find(candidate => candidate.dataset.name === item.slideName);
        const where = item.slideName === null ? ui('images.logo') : (scene ? slideNumberText(scenes.indexOf(scene)) + '. ' + titleOf(scene) : item.slideName);
        const record = this.swapped.get(item.key);
        const description = (item.element.getAttribute('alt') || '') + (record ? ' · ' + record.fileName : '');
        if (search && !(where + ' ' + description).toLowerCase().includes(search)) return '';
        return '<div class="image-row' + (record ? ' is-changed' : '') + '" data-image="' + index + '">' +
          '<img src="' + escapeHtml(pictureFileOf(item.element)) + '" alt="" decoding="async">' +
          '<div><div class="text-row-where">' + escapeHtml(where) + '</div><div class="image-row-description">' + escapeHtml(description) + '</div></div>' +
          '<div class="image-row-actions"><button class="image-row-replace">' + escapeHtml(ui('images.replace')) + '</button>' +
          '<button class="text-row-reset image-row-reset" title="' + escapeHtml(ui('images.reset')) + '" aria-label="' + escapeHtml(ui('images.reset')) + '">↺</button></div></div>';
      }).join('');
    },
    /** A click in the Images tab: Replace… asks for a file, ↺ puts the original back. */
    onListClick(event) {
      const row = event.target.closest('.image-row');
      if (!row) return false;
      const item = this.items[Number(row.dataset.image)];
      if (event.target.closest('.image-row-reset')) { this.reset(item); return true; }
      if (event.target.closest('.image-row-replace')) {
        const picker = document.createElement('input');
        picker.type = 'file';
        picker.accept = 'image/*';
        picker.addEventListener('change', () => { if (picker.files[0]) this.replace(item, picker.files[0]); });
        picker.click();
        return true;
      }
      return false;
    },
  };

  /** After an image changed: the presenter view's preview, the Slides drawer and the Images tab. */
  function afterImagesChanged() {
    if (presenter.panel) presenter.panel.dataset.previewFor = '';
    if (hasPresenterView()) slidesDrawer.markOutOfDate();
    textEditor.markOutOfDate();
    textEditor.refreshIfNeeded();
    updatePresenterView();
    if (settingsPanel.isOpen()) settingsPanel.render();   // (its count of swapped pictures)
  }
