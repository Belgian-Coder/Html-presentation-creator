//@ Section 17: officeImport, File › Import › Slides from a PowerPoint or Word file… (also a .pptx or .docx dropped on the slide): the window that lists what comes in, then the slides as one undo step
//@ uses: zipReader, officeOutline, outlineSlides, editor, editorCanvas, editorTables, mediaInventory, mediaShrink, addAsset, writeAssetsOf, blobToDataUrl, countText, escapeHtml, showToast, askToConfirm, slugOf, CONFIG (from 17-editor-office-read, 17-editor-outline-pictures, 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 19c-tables, 17-editor-links-media, 17-editor-shrink, 15-images, 03-helpers, 03c-interface, 01-config)
//@ where: editor-only
  /* ---- File › Import › Slides from a PowerPoint or Word file… ----
     The file is read here, in this browser (zipReader, officeOutline: nothing is sent anywhere). A window lists the slides it
     makes, each with a tick box (hidden PowerPoint slides start unticked), and Include the speaker notes / the pictures. Import
     puts the ticked ones after the selected slide as ONE undo step: a title slide, chapter dividers, a picture with its points,
     and the outline's own layouts for the rest (outlineSlides.build); sub-points keep their level. Pictures go into the
     ASSETS block; a big one offers Make smaller. An old .ppt/.doc or a file with a password gets a message saying what to do. */
  const officeImport = {
    MAX: 150,   // at most this many slides from one file
    MIME: { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', avif: 'image/avif' },
    SECONDS: { title: 30, picture: 45, table: 50 },

    /** Asks for the file (File › Import › Slides from a PowerPoint or Word file…). */
    pick() { editorCanvas.pickFile('.pptx,.docx,.ppsx,.potx,.dotx,.pptm,.docm,.ppt,.doc,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.wordprocessingml.document', file => this.read(file)); },
    /** True for a PowerPoint or Word file by its name (the old .ppt and .doc too: they get a message). */
    isOfficeFile(file) { return /\.(pptx|ppsx|potx|pptm|docx|dotx|docm|ppt|pps|doc)$/i.test((file && file.name) || ''); },
    /** Reads the file and opens the window; a file it cannot read gets a message that says why. */
    async read(file, replaceExample = false) {
      if (file.size > CONFIG.editor.largeFileBytes && !askToConfirm(ui('editor.largeFile', { size: Math.round(file.size / 1048576) }))) return;
      const say = key => showToast(ui(key, { file: file.name }));
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const kind = zipReader.kindOf(bytes);
        if (kind === 'ole') { say(zipReader.isEncrypted(bytes) ? 'officeImport.password' : 'officeImport.oldFormat'); return; }
        if (kind !== 'zip') { say('officeImport.notOffice'); return; }
        if (typeof DecompressionStream !== 'function') { say('officeImport.noBrowser'); return; }
        const read = zipReader.open(bytes);
        const type = read.has('ppt/presentation.xml') ? 'pptx' : read.has('word/document.xml') ? 'docx' : '';
        if (!type) { say('officeImport.notOffice'); return; }
        const result = await officeOutline[type](read);
        const info = {}, slides = officeOutline.plan(result.slides, slide => outlineSlides.decide(slide), info);
        if (!slides.length) { say(result.skipped ? 'officeImport.unreadable' : 'officeImport.empty'); return; }
        this.open(file.name, slides, read, Object.assign(result, info), replaceExample);
      } catch (error) {
        const code = error && error.message;
        say(code === 'zip-encrypted' ? 'officeImport.password' : code === 'zip-too-big' ? 'officeImport.tooBig' : 'officeImport.unreadable');
      }
    },
    /** The window: what the file holds, a tick box a slide, notes and pictures on or off, Import. */
    open(fileName, slides, read, result, replaceExample = false) {
      const capped = slides.length > this.MAX, list = slides.slice(0, this.MAX);
      const dialog = editor.openDialog(ui('officeImport.title', { file: fileName }), { icon: 'download' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box office-import-box"><p class="editor-note is-tip"></p><p class="outline-summary" role="status"></p><p class="editor-note is-warning office-import-warn" hidden></p>' +
        '<div class="editor-buttons office-import-choose"><button type="button" class="office-import-all"></button></div><ol class="outline-list office-import-list"></ol>' +
        '<label class="editor-check"><input type="checkbox" class="office-import-notes" checked><span></span></label>' +
        '<label class="editor-check"><input type="checkbox" class="office-import-pictures" checked><span></span></label>' +
        '<div class="editor-buttons outline-actions"><button type="button" class="is-primary office-import-go"></button></div></div>';
      const box = grid.querySelector('.office-import-box'), rows = box.querySelector('.office-import-list'), go = box.querySelector('.office-import-go'), all = box.querySelector('.office-import-all');
      box.querySelector('.is-tip').textContent = ui('officeImport.intro') + (replaceExample ? ' ' + ui('editor.importReplacesExample') : '');
      box.querySelector('.office-import-notes').nextElementSibling.textContent = ui('officeImport.notes');
      box.querySelector('.office-import-pictures').nextElementSibling.textContent = ui('officeImport.pictures');
      list.forEach((slide, index) => rows.appendChild(this.row(slide, index)));
      const pictures = list.filter(slide => slide.picture).length, dropped = (result.dropped || 0) + result.slides.reduce((sum, record) => sum + (record.dropped || 0), 0) + result.slides.reduce((sum, record) => sum + Math.max(0, record.pictures.length - 1), 0);
      box.querySelector('.office-import-pictures').closest('label').hidden = !pictures;
      box.querySelector('.office-import-notes').closest('label').hidden = !list.some(slide => slide.notes.length);
      const warnings = [];
      if (capped) warnings.push(ui('officeImport.capped', { max: this.MAX, count: slides.length }));
      if (dropped) warnings.push(countText(dropped, 'officeImport.droppedOne', 'officeImport.dropped'));
      const graphics = result.slides.reduce((sum, record) => sum + (record.graphics || 0), 0);
      if (graphics) warnings.push(countText(graphics, 'officeImport.chartsOne', 'officeImport.charts'));
      if (list.some(slide => slide.hidden)) warnings.push(ui('officeImport.hiddenNote'));
      if (result.empty) warnings.push(countText(result.empty, 'officeImport.emptyLeftOne', 'officeImport.emptyLeft'));
      if (result.skipped) warnings.push(countText(result.skipped, 'officeImport.skippedOne', 'officeImport.skipped'));
      const split = result.split || [];
      if (split.length === 1) warnings.push(ui('officeImport.splitOne', { title: split[0].title.length > 60 ? split[0].title.slice(0, 60).replace(/\s+\S*$/, '') + '…' : split[0].title, count: split[0].parts }));
      else if (split.length) warnings.push(ui('officeImport.split', { count: split.length }));
      const warn = box.querySelector('.office-import-warn');
      warn.textContent = warnings.join(' ');
      warn.hidden = !warnings.length;
      const ticked = () => Array.from(rows.querySelectorAll('input[type="checkbox"]')).filter(input => input.checked).map(input => list[Number(input.dataset.index)]);
      const update = () => {
        const chosen = ticked(), seconds = chosen.reduce((sum, slide) => sum + (this.SECONDS[slide.kind] || outlineSlides.SECONDS[slide.kind] || 40), 0);
        box.querySelector('.outline-summary').textContent = countText(chosen.length, 'officeImport.summaryOne', 'officeImport.summary', { total: list.length, minutes: Math.max(1, Math.round(seconds / 60)) });
        go.textContent = countText(chosen.length, 'officeImport.goOne', 'officeImport.go');
        go.disabled = !chosen.length;
        all.textContent = ui(chosen.length === list.length ? 'editor.importClear' : 'editor.importAll');
      };
      rows.addEventListener('change', update);
      all.addEventListener('click', () => { const on = ticked().length !== list.length; rows.querySelectorAll('input[type="checkbox"]').forEach(input => { input.checked = on; }); update(); });
      go.addEventListener('click', () => {
        const chosen = ticked();
        if (!chosen.length) return;
        go.disabled = true;
        this.insert(chosen, { notes: box.querySelector('.office-import-notes').checked, pictures: box.querySelector('.office-import-pictures').checked, box }, read, fileName, replaceExample)
          .catch(error => { go.disabled = false; showToast(ui(error?.message === 'zip-too-big' ? 'officeImport.tooBig' : 'officeImport.unreadable', { file: fileName })); });
      });
      update();
      if (!go.disabled) go.focus({ preventScroll: true });   // (Enter imports; Choose none is a step away, never the first key)
    },
    /** One line of the list: a tick box, the layout, the title, what it holds besides and its words. */
    row(slide, index) {
      const item = document.createElement('li'), label = document.createElement('label'), box = document.createElement('input'), line = document.createElement('span');
      label.className = 'editor-check';
      box.type = 'checkbox';
      box.checked = !slide.hidden;
      box.dataset.index = String(index);
      const kind = document.createElement('b'), title = document.createElement('bdi');
      kind.textContent = ui(slide.kind === 'title' || slide.kind === 'picture' || slide.kind === 'table' ? 'officeImport.kind.' + slide.kind : 'editor.outlineKind.' + slide.kind);
      title.textContent = slide.title || (slide.picture && slide.picture.alt) || ui('editor.outlineUntitled');
      const extras = [slide.table ? countText(slide.table.rows.length, 'officeImport.rowsOne', 'officeImport.rows') : '', slide.points.length ? countText(slide.points.length, 'editor.outlinePointsOne', 'editor.outlinePoints') : '', slide.picture ? ui('officeImport.picture') : '', slide.notes.length ? ui('editor.outlineNotes') : '', slide.hidden ? ui('officeImport.hidden') : ''].filter(Boolean);
      line.append(kind, ' ', title, extras.length ? ' · ' + extras.join(' · ') : '');
      label.append(box, line);
      item.appendChild(label);
      const words = slide.kind === 'title' ? slide.subtitle : slide.table ? slide.table.header.filter(Boolean).join(' · ') : outlineSlides.contentOf(slide);
      if (words) { const small = document.createElement('small'); small.className = 'outline-content'; small.textContent = words; item.appendChild(small); }
      return item;
    },
    /** The pictures the slides use, read from the package: path -> data URL (one a browser cannot show is left out). */
    async loadPictures(slides, read) {
      const pictures = new Map();
      for (const slide of slides) {
        const path = slide.picture && slide.picture.path;
        if (!path || pictures.has(path)) continue;
        pictures.set(path, null);
        const bytes = await read(path, true).catch(error => { if (error?.message === 'zip-too-big') throw error; return null; });
        if (!bytes || !bytes.length) continue;
        const type = this.MIME[(path.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
        const dataUrl = await blobToDataUrl(new Blob([bytes], { type }));
        const probe = new Image();
        probe.src = dataUrl;
        if (await probe.decode().then(() => probe.naturalWidth > 0, () => false)) pictures.set(path, dataUrl);
      }
      return pictures;
    },
    /** Import: the chosen slides after the selected one as ONE undo step; a big picture offers Make smaller. */
    async insert(slides, options, read, fileName, replaceExample = false) {
      const newest = () => editor.history[editor.history.length - 1], before = newest(), model = editor.model;
      // (a section header that was left unticked names no chapter of the others)
      const sources = new Set(slides.map(slide => slide.source));
      slides = slides.map(slide => (slide.chapterSource === undefined || sources.has(slide.chapterSource) ? slide : Object.assign({}, slide, { chapter: '' })));
      const pictures = options.pictures ? await this.loadPictures(slides, read) : new Map();
      if (!(await editor.whenModelFree())) { showToast(ui('officeImport.busy')); return; }
      // (the window was closed while the pictures loaded, or the work is another one now: the import is off)
      if (editor.model !== model || !options.box.isConnected || options.box.closest('.editor-dialog').hidden) return;
      editorCanvas.finishTyping();
      if (newest() !== before) replaceExample = false;   // (the example was changed while the pictures loaded: it is the person's work now, so it stays)
      editor.closeDialog();
      const importedScenes = new Map();
      const inserted = [], samplesGone = replaceExample ? 0 : editor.clearSamplesFirst();   // (their own step first: Undo takes the new slides)
      editor.nextLabel = ui('officeImport.history', { count: slides.length });
      try {
        editor.edit(() => {
          const assets = editor.modelAssets();
          const gone = replaceExample ? editor.modelScenes().slice() : [];   // (the example slides of the welcome's Import)
          let after = gone.length ? gone[gone.length - 1] : editor.selected;   // (the example goes only once a slide has been made: all failing leaves the deck as it was)
          slides.forEach(slide => runSafely('office slide', () => {
            after = editor.insertSlide(this.build(slide, options, assets, pictures, fileName), after);
            importedScenes.set(slide, after);
            inserted.push(after);
          }));
          if (inserted.length) gone.forEach(scene => editor.detachSlide(scene));
          else gone.length = 0;
          if (gone.length) {   // (the example gives way to another talk: its own id, data, title and language, as Start fresh)
            editor.dropTalkBlocks();
            editor.startTalk(0);
            const code = notesLanguageOf(slides, editorLanguages.originalCode());
            editor.model.getElementById('deck').removeAttribute('data-languages');
            editor.model.documentElement.setAttribute('lang', code);
            editor.model.title = (slides.find(slide => slide.kind === 'title' && slide.title) || {}).title || fileName.replace(/\.[^.]+$/, '');
            const heading = editor.model.querySelector('title');   // (setting the title above creates it if missing)
            heading.getAttributeNames().forEach(name => heading.removeAttribute(name));
          }
          editorTalkView.joinActive(inserted);
          writeAssetsOf(editor.model, assets);
          this.keepTables(slides.filter(slide => importedScenes.has(slide)), fileName, importedScenes);
          if (gone.length) editorRoutes.dropMissing(gone.map(scene => scene.getAttribute('data-name')));
        }, { render: false });
      } finally { editor.nextLabel = null; }
      if (replaceExample && inserted.length) editor.bindNewTalk();
      if (inserted.length) editor.select(inserted[0]); else editor.renderAll();
      const big = Array.from(pictures.values()).filter(dataUrl => dataUrl && dataUrl.length > CONFIG.editor.largePictureBytes && /^data:image\/(png|jpeg|webp)/.test(dataUrl));
      editor.saySamplesGone(samplesGone);
      const message = countText(inserted.length, 'officeImport.importedOne', 'officeImport.imported');
      if (big.length) showToast(message + ' ' + countText(big.length, 'officeImport.bigPicturesOne', 'officeImport.bigPictures'), null, { label: ui('editor.pictureBigShrink'), run: () => { mediaInventory.open(); mediaShrink.open(); } });
      else editor.undoToast(message);
    },
    /** One slide made from its plan: the title slide, a picture with its points, or the outline's layouts; sub-points keep their level, a hidden slide is skipped in the talk. */
    build(plan, options, assets, pictures, fileName) {
      const slide = Object.assign({}, plan, { notes: options.notes ? plan.notes : [], points: plan.points.slice(), levels: plan.levels.slice() });
      const dataUrl = slide.picture && pictures.get(slide.picture.path);
      if (slide.kind === 'picture' && !dataUrl) {   // (pictures left out, or one this browser cannot show: the words only)
        slide.kind = '';
        if (!slide.title) slide.title = (slide.picture && slide.picture.alt) || '';
        if (slide.levels.some(level => level > 0)) slide.kind = 'points'; else outlineSlides.decide(slide);
      }
      const scene = slide.kind === 'title' ? this.buildTitle(slide) : slide.kind === 'picture' ? this.buildPicture(slide, assets, dataUrl, fileName) : slide.kind === 'table' ? this.buildTable(slide) : outlineSlides.build(slide);
      if (slide.kind === 'points' || slide.kind === 'picture') {
        const items = scene.querySelectorAll('.big-list > li');
        if (items.length === slide.levels.length) items.forEach((item, index) => { if (slide.levels[index] > 0) item.setAttribute('data-level', '2'); });
      }
      if (this.SECONDS[slide.kind]) scene.setAttribute('data-estimate', String(this.SECONDS[slide.kind]));
      if (slide.hidden) scene.setAttribute('data-skip', '');
      return scene;
    },
    /** The tables of numbers among the slides become data tables (All slides › Data tables…: ready for a chart); a table cut over slides is one data table. Inside the import's undo step. */
    keepTables(slides, fileName, importedScenes = new Map()) {
      const tables = editorTables.tables(), seen = new Set();
      slides.forEach(slide => {
        const table = slide.table;
        if (!table || !table.numbers || seen.has(table.header)) return;
        seen.add(table.header);
        const rows = slides.filter(other => other.table && other.table.header === table.header).flatMap(other => other.table.rows);
        const made = editorTables.fromLines([table.header].concat(rows));
        if (!made) return;
        made.name = editorTables.freshName(String(slide.title || fileName.replace(/\.[^.]+$/, '')).replace(/ \(\d+\)$/, ''), tables.map(other => other.name));
        tables.push(made);
        slides.forEach(part => { if (part.table?.header === table.header) importedScenes.get(part)?.setAttribute('data-office-table', made.name); });
      });
      if (seen.size) editorTables.save(tables);
    },
    /** A copy of a layout (by its name), or of an empty slide when this file has no such layout. */
    layout(name) {
      const template = editor.templateScenes().find(scene => scene.getAttribute('data-name') === name);
      return (template || editor.blankSlide()).cloneNode(true);
    },
    /** The title slide: the title, the subtitle under it (no label above it). */
    buildTitle(slide) {
      const scene = this.layout('template-title'), heading = scene.querySelector('h1, h2'), subtitle = scene.querySelector('.subtitle'), label = scene.querySelector('.eyebrow');
      if (label) label.remove();
      if (heading) heading.textContent = slide.title;
      if (subtitle && slide.subtitle) subtitle.textContent = slide.subtitle; else if (subtitle) subtitle.remove();
      outlineSlides.finishBuilt(scene, Object.assign({}, slide, { kind: 'chapter' }));
      return scene;
    },
    /** A table (the Table layout): its header row, its rows; columns of numbers to the right in even figures. */
    buildTable(slide) {
      const scene = this.layout('template-table'), doc = scene.ownerDocument;
      const label = scene.querySelector('.eyebrow'), heading = scene.querySelector('h1, h2');
      let table = scene.querySelector('table');
      if (label && slide.chapter) label.textContent = slide.chapter; else if (label) label.remove();
      if (heading && slide.title) heading.textContent = slide.title; else if (heading) heading.remove();
      if (!table) {
        table = doc.createElement('table');
        table.className = 'data-table reveal';
        (scene.querySelector('.content') || scene).appendChild(table);
      }
      const line = (cells, tag) => { const row = doc.createElement('tr'); cells.forEach(text => { const cell = doc.createElement(tag); cell.textContent = text; row.appendChild(cell); }); return row; };
      const head = doc.createElement('thead'), body = doc.createElement('tbody');
      head.appendChild(line(slide.table.header, 'th'));
      slide.table.rows.forEach(cells => { body.append(doc.createTextNode('\n            '), line(cells, 'td')); });
      body.appendChild(doc.createTextNode('\n          '));
      table.replaceChildren(doc.createTextNode('\n          '), head, doc.createTextNode('\n          '), body, doc.createTextNode('\n        '));
      table.setAttribute('data-table-header', '');
      table.toggleAttribute('data-table-numbers', !!slide.table.numbers);
      outlineSlides.finishBuilt(scene, Object.assign({}, slide, { kind: 'points', title: slide.title || slide.table.header.filter(Boolean).join(' · ') }));
      return scene;
    },
    /** A picture with its points (the image and text layout): the picture fills the layout's picture place, its description as alt text. */
    buildPicture(slide, assets, dataUrl, fileName) {
      const scene = this.layout('template-image'), doc = scene.ownerDocument;
      const label = scene.querySelector('.eyebrow'), heading = scene.querySelector('h1, h2'), list = scene.querySelector('.big-list'), holder = scene.querySelector('.image-placeholder');
      if (label && slide.chapter) label.textContent = slide.chapter; else if (label) label.remove();
      if (heading && slide.title) heading.textContent = slide.title; else if (heading) heading.remove();
      if (list && slide.points.length) outlineSlides.refill(list, list.querySelector('li'), slide.points, (copy, point) => { copy.replaceChildren(); const words = doc.createElement('span'); words.textContent = point; copy.appendChild(words); });
      else if (list) list.remove();
      if (holder) {
        const base = (slide.picture.path.split('/').pop() || 'picture').replace(/\.[^.]+$/, '');
        const name = addAsset(assets, dataUrl, slugOf(fileName.replace(/\.[^.]+$/, '')).slice(0, 24) + '-' + base);
        const frame = doc.createElement('div');
        frame.className = Array.from(holder.classList).filter(item => item !== 'image-placeholder').concat('image-frame').join(' ');
        if (holder.getAttribute('style')) frame.setAttribute('style', holder.getAttribute('style'));
        const image = doc.createElement('img');
        image.setAttribute('alt', slide.picture.alt || '');
        image.setAttribute('data-asset', name);
        frame.appendChild(image);
        holder.replaceWith(frame);
        const columns = frame.parentElement;
        if (!slide.points.length && columns && columns.classList.contains('two-columns')) columns.replaceWith(frame);   // (a picture alone: the whole width)
      }
      outlineSlides.finishBuilt(scene, Object.assign({}, slide, { kind: 'points', title: slide.title || slide.picture.alt || '' }));
      return scene;
    },
  };
