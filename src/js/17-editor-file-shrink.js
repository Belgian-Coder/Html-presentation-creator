//@ Section 17: fileShrink, File › Make this file smaller…: one window with every picture that can be saved smaller, the files nothing uses, and the video and sound that stay, sizes before and after, one undo step.
//@ uses: dataBlocks, mediaInventory, mediaShrink, pictureOptimiser, editor, editorCanvas, escapeHtml, showToast, hasOwn, writeAssetsOf, ui, CONFIG, runSafely (from 01b-data-blocks, 17-editor-links-media, 17-editor-shrink, 17-editor-picture-optimise, 17-editor-core-editor, 18-editor-canvas, 03-helpers, 03c-interface, 15-images, 04-texts, 01-config)
//@ where: editor-only
  /* ---- File › Make this file smaller… ----
     The pictures already in the deck are saved the way a new picture is (pictureOptimiser: at most 2560 px, 3840 for a background or a
     slide-wide picture, WebP, AVIF or PNG, the original when that is not smaller; an SVG is cleaned). The window says the file's size and
     what it is made of, lists each picture with its size before and after, then the files nothing uses (Save drops them anyway; here they
     go at once), then video and sound with their sizes (they are never changed). Make smaller writes everything as ONE undo step; with
     nothing to make smaller it is not shown and Done is the one way out. */
  const fileShrink = {
    MIN_PICTURE: 20000,   // a picture of fewer characters in the file is not listed (a small icon)
    MIN_SVG: 3000,        // an SVG of fewer characters is not listed
    round: 0,             // counts the times the window was drawn, so an old calculation stops
    grid: null,           // the window's content while it is open
    items: [],            // [{ name, kind: 'picture' | 'unused' | 'media', size, type }]
    results: new Map(),   // picture name -> { after, from, to } | { stays } | { failed }
    source: {},           // the pictures' files as they are now: name -> data URL
    parts: null,          // what the file is made of (partsOf), for the line under the note

    /** What the window lists, from a scan: [{ name, kind, size, type }] biggest first inside each kind (pure on the scan). `blocksRead` false:
        the block masters could not be read, so a file only they use looks unused; no file is listed as unused then (Save keeps them all too). */
    listOf(scan, blocksRead = true) {
      const { assets, uses } = scan;
      return Object.keys(assets).map(name => {
        const data = String(assets[name]), use = uses.get(name), { kind, format } = mediaInventory.kindOf(data);
        if (!use || /^data:text\/vtt/i.test(data)) return null;
        if (mediaInventory.isUnused(use)) return blocksRead ? { name, kind: 'unused', size: data.length, type: format } : null;
        if (kind === 'video' || kind === 'audio') return { name, kind: 'media', size: data.length, type: format };
        if (kind !== 'image') return null;
        const isSvg = /^data:image\/svg/i.test(data);
        if (data.length < (isSvg ? this.MIN_SVG : this.MIN_PICTURE) || (!isSvg && !pictureOptimiser.RASTER.test(mediaShrink.mimeOf(data)))) return null;
        return { name, kind: 'picture', size: data.length, type: format };
      }).filter(Boolean).sort((a, b) => b.size - a.size);
    },
    /** The totals for the results so far: { before, after, count (the files that change), waiting (the pictures not worked out yet) }. */
    totals(items, results) {
      let before = 0, after = 0, count = 0, waiting = 0;
      items.forEach(item => {
        if (item.kind === 'unused') { before += item.size; count++; return; }
        if (item.kind !== 'picture') return;
        const result = results.get(item.name);
        if (!result) { waiting++; return; }
        if (result.after) { before += item.size; after += result.after.length; count++; }
      });
      return { before, after, count, waiting };
    },

    /** What the file is made of, in characters as Save writes them: { fonts, code (style sheet and program), texts (interface texts), pictures, media (video and sound) } (pure on `model` and its `assets`;
        `unused`: the names of the files Save leaves out, which are not counted). */
    partsOf(model, assets, unused = new Set()) {
      const textOf = element => (element ? element.textContent.length : 0);
      const parts = { fonts: textOf(model.getElementById('deckFonts')), code: 0, texts: textOf(model.getElementById('deckUiTexts')), pictures: 0, media: 0 };
      model.querySelectorAll('script, style').forEach(element => { if (!element.id || /^deck(Custom|Css)/i.test(element.id)) parts.code += textOf(element); });   // (the packed pieces, the start-up scripts and the user's own code; data blocks have an id)
      Object.keys(assets).filter(name => !unused.has(name)).forEach(name => { const data = String(assets[name]); parts[/^data:image\//i.test(data) ? 'pictures' : 'media'] += data.length; });
      return parts;
    },
    /** The names of the files Save leaves out (nothing uses them; none when the block masters cannot be read: Save keeps them all then) (pure on the scan). */
    droppedOf(scan, blocksRead = true) {
      if (!blocksRead) return new Set();
      return new Set(Object.keys(scan.assets).filter(name => { const use = scan.uses.get(name); return use ? mediaInventory.isUnused(use) : !/^data:text\/vtt/i.test(String(scan.assets[name])); }));
    },
    /** The line under the note: the file's size when saved (`total`, null while it is worked out) and its parts (partsOf), each in MB. */
    partsText(parts, total) {
      const size = value => mediaInventory.megabytes(Math.max(0, value));
      const known = parts.fonts + parts.code + parts.texts + parts.pictures + parts.media;
      return ui('shrinkFile.parts', { total: total ? size(total) : '…', fonts: size(parts.fonts), code: size(parts.code), texts: size(parts.texts), pictures: size(parts.pictures), media: size(parts.media), rest: total ? size(total - known) : '…' });
    },
    /** True when the model's picture element `img` fills its slide (a bleed or full frame, or 90% of the slide wide or more): kept up to 3840 px, as editorCanvas.fillsSlide keeps a new one. */
    fillsSlideIn(img) {
      for (let node = img; node && !node.matches('section.scene'); node = node.parentElement) {
        if (/(^|\s)is-(bleed|full)(\s|$)/.test(node.getAttribute('class') || '')) return true;
        const width = /(?:^|;)\s*width:\s*([\d.]+)(%|px)/.exec(node.getAttribute('style') || '');
        if (width && Number(width[1]) >= (width[2] === '%' ? 90 : CONFIG.stage.width * 0.9)) return true;
      }
      return false;
    },
    /** True when the picture `name` is a slide's background or a slide-wide picture somewhere in `model`. */
    fills(model, name) {
      const quoted = CSS.escape(name);
      return !!model.querySelector('[data-asset-background="' + quoted + '"]') || Array.from(model.querySelectorAll('img[data-asset="' + quoted + '"]')).some(img => this.fillsSlideIn(img));
    },

    /** Opens the window and works the pictures out. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('shrinkFile.title'), { done: true, icon: 'image' });
      this.grid = dialog.querySelector('.editor-template-grid');
      this.start();
    },
    /** True while the window is open. */
    isShown() { return !!this.grid && this.grid.isConnected && !!this.grid.querySelector('.shrink-file-box') && !this.grid.closest('.editor-dialog').hidden; },
    /** Scans the file, draws the list and starts the calculation. */
    start() {
      const scan = mediaInventory.scan();
      this.items = this.listOf(scan, this.blocksRead());
      this.parts = this.partsOf(editor.model, scan.assets, this.droppedOf(scan, this.blocksRead()));
      this.results = new Map();
      this.source = Object.fromEntries(this.items.filter(item => item.kind === 'picture').map(item => [item.name, scan.assets[item.name]]));
      this.draw();
      this.calculate();
    },
    /** True when the block masters could be read (pruneAssetsOf keeps every file when they cannot). */
    blocksRead() { return dataBlocks.readable('deckBlocks', editor.model); },
    /** One section of the list: a heading and its rows ('' when there are none). */
    sectionHtml(kind, titleKey) {
      const rows = this.items.filter(item => item.kind === kind);
      if (!rows.length) return '';
      return '<section class="shrink-file-section"><h3>' + escapeHtml(ui(titleKey, { count: rows.length })) + '</h3><ul class="media-shrink-list">' +
        rows.map(item => '<li data-name="' + escapeHtml(item.name) + '" data-kind="' + kind + '"><b class="media-name">' + escapeHtml(item.name) + '</b><span class="shrink-size"></span><small class="shrink-detail"></small></li>').join('') + '</ul></section>';
    },
    /** Draws the window: the note, the three sections, the total and the buttons. */
    draw() {
      const any = this.items.length > 0;
      this.grid.innerHTML = '<div class="media-shrink-box shrink-file-box"><p class="editor-note is-tip">' + escapeHtml(ui('shrinkFile.note')) + '</p>' +
        '<p class="editor-note shrink-file-parts">' + escapeHtml(this.partsText(this.parts, null)) + '</p>' +
        (any ? '<p class="media-shrink-total" role="status" aria-live="polite"></p>' : '<p class="editor-note">' + escapeHtml(ui('shrinkFile.none')) + '</p>') +
        this.sectionHtml('picture', 'shrinkFile.secPictures') + this.sectionHtml('unused', 'shrinkFile.secUnused') + this.sectionHtml('media', 'shrinkFile.secMedia') +
        '<div class="editor-buttons"><button type="button" class="shrink-file-apply is-primary" disabled>' + escapeHtml(ui('shrinkFile.apply')) + '</button></div></div>';
      const box = this.grid.querySelector('.shrink-file-box');
      box.addEventListener('click', event => { if (event.target.closest('.shrink-file-apply')) this.apply(); });
      this.paint();
      setTimeout(() => {   // the file's size as Save writes it, worked out just after the window shows (as the media window does)
        const line = box.isConnected && box.querySelector('.shrink-file-parts');
        if (!line) return;
        const total = runSafely('file size', () => new Blob([editor.serialize()]).size, 0);
        if (total) line.textContent = this.partsText(this.parts, total);
      }, 30);
    },
    /** Works out every picture, one after the other, drawing each result as it arrives. */
    async calculate() {
      const round = ++this.round;
      for (const item of this.items) {
        if (item.kind !== 'picture') continue;
        if (round !== this.round || !this.isShown()) return;   // (the window was drawn again or closed)
        let result;
        try {
          const made = await pictureOptimiser.shrink(this.source[item.name], { fills: this.fills(editor.model, item.name) });   // (a slide's background or a slide-wide picture: kept up to 3840 px, as when it was chosen)
          result = made.changed && made.dataUrl.length < item.size ? { after: made.dataUrl, from: made.from, to: made.to } : { stays: true };
        } catch (error) { result = { failed: true }; }
        if (round !== this.round) return;
        this.results.set(item.name, result);
        this.paint();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    },
    /** The rows and the total from what is known so far. */
    paint() {
      const box = this.grid && this.grid.querySelector('.shrink-file-box');
      if (!box) return;
      const kb = size => mediaInventory.megabytes(size);
      this.items.forEach(item => {
        const row = box.querySelector('li[data-name="' + CSS.escape(item.name) + '"]');
        if (!row) return;
        const size = row.querySelector('.shrink-size'), detail = row.querySelector('.shrink-detail'), result = this.results.get(item.name);
        size.className = 'shrink-size';
        detail.textContent = '';
        if (item.kind === 'unused') { size.textContent = ui('shrinkFile.rowDropped', { before: kb(item.size) }); size.classList.add('is-gain'); return; }
        if (item.kind === 'media') { size.textContent = ui('shrinkFile.rowKept', { before: kb(item.size) }); return; }
        if (!result) { size.textContent = kb(item.size) + ' …'; return; }
        if (result.after) {
          size.textContent = ui('media.shrinkRowGain', { before: kb(item.size), after: kb(result.after.length), percent: Math.round((1 - result.after.length / item.size) * 100) });
          size.classList.add('is-gain');
          if (result.from && result.to) detail.textContent = ui('media.shrinkDimensions', { from: result.from.w + '×' + result.from.h, to: result.to.w + '×' + result.to.h });
        } else size.textContent = ui(result.failed ? 'media.shrinkRowFailed' : 'media.shrinkRowStays', { before: kb(item.size) });
      });
      const { before, after, count, waiting } = this.totals(this.items, this.results);
      const total = box.querySelector('.media-shrink-total');
      if (total) total.textContent = waiting ? ui('media.shrinkWorking') : count ? ui('shrinkFile.total', { before: kb(before), after: kb(after), size: kb(before - after), percent: Math.round((1 - after / before) * 100) }) : ui('shrinkFile.totalNone');
      const button = box.querySelector('.shrink-file-apply'), nothing = !waiting && !count;
      button.disabled = !!waiting || !count;
      button.closest('.editor-buttons').style.display = nothing ? 'none' : '';   // (nothing to make smaller: no button that cannot be pressed; the style, as the buttons' row sets its own display)
      const dialog = box.closest('.editor-dialog'), corner = dialog && dialog.querySelector('.editor-dialog-x');
      if (corner) corner.hidden = nothing;   // (then Done is the one way out; the next window sets the × again: editor.openDialog)
    },
    /** Makes every listed picture smaller and drops the unused files, as ONE undo step; the window is drawn again. */
    apply() {
      const known = mediaInventory.scan();
      const pictures = Array.from(this.results.entries()).filter(([name, result]) => result.after && known.uses.get(name) && hasOwn(known.assets, name));
      const unused = this.blocksRead() ? this.items.filter(item => item.kind === 'unused' && hasOwn(known.assets, item.name) && mediaInventory.isUnused(known.uses.get(item.name))) : [];
      if (!pictures.length && !unused.length) { showToast(ui('shrinkFile.totalNone')); return; }
      let saved = 0;
      mediaInventory.change(ui('shrinkFile.history'), () => {
        const { assets, uses } = mediaInventory.scan();
        pictures.forEach(([name, result]) => {
          const use = uses.get(name);
          if (use && hasOwn(assets, name) && !mediaInventory.isUnused(use)) saved += mediaShrink.putIn(assets, use, name, result.after);
        });
        unused.forEach(item => {
          if (hasOwn(assets, item.name) && mediaInventory.isUnused(uses.get(item.name))) { saved += String(assets[item.name]).length; delete assets[item.name]; }
        });
        writeAssetsOf(editor.model, assets);
      });
      showToast(ui('shrinkFile.done', { size: mediaInventory.megabytes(saved) }));
      this.start();
      const done = this.grid.closest('.editor-dialog').querySelector('[data-action="close-dialog"]');
      if (done) done.focus();   // (the button pressed is gone with the redraw: the keyboard stays in the window, on Done)
    },
  };
