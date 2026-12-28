//@ Section 17: mediaShrink (make pictures smaller) and editorHeldImports.
//@ uses: mediaInventory, escapeHtml, editor, hasOwn, showToast, addAsset, writeAssetsOf, SESSION_KEYS, blobToDataUrl, pictureOptimiser (from 17-editor-links-media, 03-helpers, 17-editor-core-editor, 03c-interface, 15-images, 02-state, 17-editor-picture-optimise)
//@ where: editor-only
  /* ---- Pictures and media › Make smaller… ----
     Large PNG, JPEG and WebP pictures (over 300 KB in the file) that a slide, the logo or a layout uses can be saved at a
     smaller size: a largest width (1920, 2560 or as it is), a quality and a format (WebP, or JPEG with a picture that has see-through
     parts kept as PNG). The window shows each picture's size before and after and the total saving as the choices change;
     a picture that would not get smaller stays. Make smaller re-encodes through a canvas and writes the new files as ONE
     undo step. SVG, animated pictures (GIF, animated PNG or WebP), video and sound are never touched. */
  const mediaShrink = {
    /** A big new picture (replaced, dropped or pasted): a message offers Make smaller. */
    offerFor(dataUrl) {
      if (dataUrl.length > CONFIG.editor.largePictureBytes && this.mimeOf(dataUrl).match(/png|jpeg|webp/)) showToast(ui('editor.pictureBig', { size: mediaInventory.megabytes(dataUrl.length) }), null, { label: ui('editor.pictureBigShrink'), run: () => { mediaInventory.open(); this.open(); } });
    },
    MIN_SIZE: 300 * 1024,
    options: { width: 1920, quality: 80, format: 'webp' },   // the choices (width 0: keep the size)
    results: new Map(),   // picture name -> what the choices make of it: { after, from, to } | { stays } | { animated } | { failed }
    round: 0,             // counts the times the choices changed, so an old calculation stops
    list: [],             // the pictures of the open view: [{ name, size }]
    source: {},           // their files as they are now: name -> data URL

    /** The pictures that may be made smaller: [{ name, size }] biggest first (PNG, JPEG or WebP over 300 KB, in use; not one a layout also names: its old file would stay, so the file would grow). `known`: a scan the caller has. */
    candidates(known) {
      const { assets, uses } = known || mediaInventory.scan();
      return Object.keys(assets).filter(name => /^data:image\/(png|jpeg|jpg|webp)[;,]/i.test(assets[name]) && String(assets[name]).length > this.MIN_SIZE && uses.has(name) && !mediaInventory.isUnused(uses.get(name)) && !uses.get(name).templates && !uses.get(name).elsewhere)
        .map(name => ({ name, size: String(assets[name]).length })).sort((a, b) => b.size - a.size);
    },
    /** The picture type of a data: URL ("image/jpeg"). */
    mimeOf(dataUrl) { return ((/^data:(image\/[a-z0-9.+-]+)/i.exec(dataUrl) || [])[1] || '').toLowerCase().replace('image/jpg', 'image/jpeg'); },
    /** True for an animated PNG (an acTL chunk before the first IDAT, found by walking the whole file's chunks), an animated WebP (an ANIM or ANMF chunk, or the animation flag) or an animated AVIF (the brand "avis" in its ftyp box). */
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
      if (mime === 'image/avif') {
        if (bytes.length < 16 || name(4) !== 'ftyp') return false;
        const end = Math.min(bytes.length, (bytes[0] << 24 | bytes[1] << 16 | bytes[2] << 8 | bytes[3]) >>> 0);   // (the box: its size, "ftyp", the major brand, a version, then the compatible brands)
        if (name(8) === 'avis') return true;
        for (let at = 16; at + 4 <= end; at += 4) if (name(at) === 'avis') return true;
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
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (this.isAnimated(bytes, mime)) return { animated: true };
      const wide = pictureOptimiser.colourProfileOf(bytes, mime) === 'wide';   // (round 319: as Make this file smaller: wide colours stay wide, or the picture stays)
      if (wide && !pictureOptimiser.canDrawP3()) return { stays: true };
      let picture = null;
      try {
        if (wide) throw new Error('a picture element');   // (the canvas converts its colours)
        picture = await createImageBitmap(blob);
      } catch (error) { picture = new Image(); picture.src = dataUrl; await picture.decode(); }
      const from = { w: picture.width, h: picture.height };
      const scale = options.width ? Math.min(1, options.width / from.w) : 1;
      const to = { w: Math.max(1, Math.round(from.w * scale)), h: Math.max(1, Math.round(from.h * scale)) };
      const canvas = document.createElement('canvas');
      let type = options.format === 'webp' ? 'image/webp' : 'image/jpeg', out;
      try {
        canvas.width = to.w; canvas.height = to.h;
        (wide ? canvas.getContext('2d', { colorSpace: 'display-p3' }) : canvas.getContext('2d')).drawImage(picture, 0, 0, to.w, to.h);
        if (type === 'image/jpeg' && mime !== 'image/jpeg' && this.hasTransparency(canvas)) type = 'image/png';   // (see-through parts need PNG or WebP)
        out = await new Promise(resolve => canvas.toBlob(resolve, type, options.quality / 100));
      } finally {
        canvas.width = canvas.height = 0;
        if (picture.close) picture.close();
      }
      if (!out || out.type !== type) return { failed: true };
      if (wide && pictureOptimiser.colourProfileOf(new Uint8Array(await out.arrayBuffer()), type) !== 'wide') return { stays: true, from, to };   // (the new file lost the wide colours)
      const after = await blobToDataUrl(out);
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
    /** Draws the Make pictures smaller view: the options and the list of pictures. */
    drawView() {
      const list = this.list, choice = this.options;
      const widthOption = (value, key) => '<option value="' + value + '"' + (choice.width === value ? ' selected' : '') + '>' + escapeHtml(ui(key)) + '</option>';
      mediaInventory.grid.innerHTML = '<div class="media-box media-shrink-box"><p class="editor-note is-tip">' + escapeHtml(ui('media.shrinkNote')) + '</p>' +
        (mediaInventory.blocksRead() ? '' : '<p class="editor-note is-warning">' + escapeHtml(ui('media.blocksUnread')) + '</p>') +
        '<div class="media-shrink-options">' +
        '<label><span>' + escapeHtml(ui('media.shrinkWidth')) + '</span><select data-shrink="width">' + widthOption(1920, 'media.shrinkWidth1920') + widthOption(2560, 'media.shrinkWidth2560') + widthOption(0, 'media.shrinkWidthKeep') + '</select></label>' +
        '<label><span>' + escapeHtml(ui('media.shrinkQuality')) + ': <b class="shrink-quality-value">' + choice.quality + '</b></span><input type="range" min="40" max="95" step="5" value="' + choice.quality + '" data-shrink="quality"></label>' +
        '<label><span>' + escapeHtml(ui('media.shrinkFormat')) + '</span><select data-shrink="format"><option value="webp"' + (choice.format === 'webp' ? ' selected' : '') + '>' + escapeHtml(ui('media.shrinkFormatWebp')) + '</option><option value="jpeg"' + (choice.format === 'jpeg' ? ' selected' : '') + '>' + escapeHtml(ui('media.shrinkFormatJpeg')) + '</option></select></label></div>' +
        (list.length ? '<p class="media-shrink-total" role="status" aria-live="polite"></p><ul class="media-shrink-list">' + list.map(item => '<li data-name="' + escapeHtml(item.name) + '"><b class="media-name">' + escapeHtml(item.name) + '</b><span class="shrink-size"></span><small class="shrink-detail"></small></li>').join('') + '</ul>' : '<p class="editor-note">' + escapeHtml(ui('media.shrinkNone')) + '</p>') +
        '<div class="editor-buttons"><button type="button" class="shrink-apply is-primary" disabled>' + escapeHtml(ui('media.shrinkApply')) + '</button><button type="button" class="shrink-back">' + escapeHtml(ui('media.shrinkBack')) + '</button></div></div>';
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
        if (result.after && this.wouldRename(this.source[item.name], result.after)) result = { stays: true, from: result.from, to: result.to };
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
    /** True when the smaller file has another type (so a new name) while the blocks cannot be read: the picture then stays. */
    wouldRename(before, after) { return this.mimeOf(before) !== this.mimeOf(after) && !mediaInventory.blocksRead(); },
    /** Puts the smaller file in place of `name` in `assets` (the same name, or a new one when the type changed or a layout still names the old file); gives the bytes saved. Call inside an undo step. */
    putIn(assets, use, name, after) {
      const saved = String(assets[name]).length - after.length;
      if (this.mimeOf(assets[name]) === this.mimeOf(after) && !use.templates && !use.elsewhere) {
        assets[name] = after;   // the same name, the new data
        mediaInventory.repoint(name, name);
      } else {
        const newName = addAsset(assets, after, name.replace(/^img\//, '').replace(/\.[^.]+$/, ''));
        mediaInventory.repoint(name, newName);
        if (!use.templates && !use.elsewhere && mediaInventory.blocksRead()) delete assets[name];   // (an unread block may use the old file)
      }
      return saved;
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
          saved += this.putIn(assets, use, name, result.after);
        });
        writeAssetsOf(editor.model, assets);
      });
      showToast(ui('media.shrunk' + (replaced === 1 ? 'One' : ''), { count: replaced, size: mediaInventory.megabytes(saved) }));
    },
  };

  /* ---- A file chosen while a Save runs ----
     A picture or video that finishes loading while a Save writes is not lost when that Save reloads the page: it is kept in
     this tab's session storage (it survives the reload, and only this tab sees it) and put where it was meant after the reload
     (editorCanvas.replayImport), one undo step. A file too big for the storage is only named: the person chooses it again. */
  const editorHeldImports = {
    /** The session storage key of the files held for after a reload. */
    key() { return SESSION_KEYS.heldImports; },
    /** The files held for after a reload. */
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
