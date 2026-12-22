//@ Section 17: mediaInventory, the Pictures and media window (the files in ASSETS with their size and uses, Merge duplicates, Remove unused, Replace everywhere, Relink).
//@ uses: fileSizeText, editor, deckAssets, ui, dataBlocks, escapeHtml, assetRefsOf, editorCanvas, mediaShrink, emptyState, pictureCreditsOf, creditHtml, runSafely, editorBlocks, writeAssetsOf, showToast, addAsset (from 03-helpers-data, 17-editor-core-editor, 02-state, 04-texts, 03-helpers, 15-images, 18-editor-canvas, 17-editor-shrink, 20-editor-gallery, 19c-blocks, 03c-interface, 01b-data-blocks)
//@ where: editor-only
  /* ---- Pictures and media… (File menu, and All slides › Pictures and media) ----
     Every file kept in the ASSETS block (pictures, videos, sounds) with its size in the file, its kind and the slides
     that use it (a click goes there and selects it), biggest first, the fonts as one line; files with the same data
     under two names (Merge duplicates) and files nothing uses (Remove unused; Save drops them too). Replace everywhere…
     swaps a file for a new one on every slide that uses it. Each of these is one undo step. Pictures show as small
     thumbnails made only when their row scrolls into view (the files can be large). */
  const mediaInventory = {
    grid: null,        // the window's content while it is open
    observer: null,    // draws the thumbnails that come into view

    /** "34 KB" or "0.4 KB" (a small file, one decimal under 10 KB, so a list's rows add up to its total). */
    kilobytes(size) { return size < 1048576 ? fileSizeText(size) : Math.round(size / 1024).toLocaleString() + ' KB'; },
    /** A size in MB (from 1 MB) or else in KB. */
    megabytes(size) { return fileSizeText(size); },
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
      assetRefsOf(editor.model).forEach(({ name, attribute, element, where }) => {
        const use = useOf(name);
        if (where === 'template') { use.templates = true; return; }
        if (where === 'block') { use.blocks = true; return; }
        if (where === 'recording') { use.elsewhere = true; return; }   // (a rehearsal recording kept in the file)
        use.kinds.add(this.expectedKind(element, attribute));
        const scene = stageElement.contains(element) ? element.closest('section.scene') : null;
        if (scene) { const index = scenesNow.indexOf(scene); if (index >= 0) { use.hits.push(index); if (!use.slides.includes(index)) use.slides.push(index); } }
        else if (stageElement.contains(element) && element.closest('.logo')) use.logo = true;
        else use.elsewhere = true;
      });
      // the same data under two or more names
      const byData = new Map();
      Object.keys(assets).forEach(name => { const list = byData.get(assets[name]) || []; list.push(name); byData.set(assets[name], list); });
      const groups = Array.from(byData.values()).filter(list => list.length > 1);
      return { assets, uses, groups };
    },
    /** False when the reusable blocks cannot be read: a file that looks unused may be a block's, so none is removed or renamed away. */
    blocksRead() { return dataBlocks.readable('deckBlocks', editor.model); },
    /** What kind of file an element wants from its asset attribute: 'image', 'video', 'audio' or '' (any). */
    expectedKind(element, attribute) {
      if (/^data-narration-captions(-|$)/.test(attribute)) return '';   // (its captions, in any language)
      if (/^data-narration(-|$)/.test(attribute)) return 'audio';   // (a slide's narration)
      if (attribute === 'data-background-video') return 'video';   // (a slide's background clip)
      if (attribute !== 'data-asset') return 'image';   // (a poster or a slide background is a picture)
      const tag = element.tagName.toLowerCase();
      return tag === 'img' ? 'image' : tag === 'video' ? 'video' : tag === 'audio' ? 'audio' : '';
    },
    /** The names the slides, layouts or logo use that no file in the ASSETS block has. */
    missingNames(uses) { return Array.from(uses.keys()).filter(name => uses.get(name).missing); },
    /** True when nothing uses the file: no slide, logo, layout, block or other place. */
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

    /** Opens the media window. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('media.title'), { done: true, icon: 'image' });
      this.grid = dialog.querySelector('.editor-template-grid');
      this.render();
    },
    /** True while the media window is open. */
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
      const blocksRead = this.blocksRead();
      const unused = blocksRead ? Object.keys(assets).filter(name => this.isUnused(uses.get(name))) : [];
      const merges = blocksRead ? this.mergeable(groups, uses) : [];
      const shrinkable = mediaShrink.candidates({ assets, uses }).length;   // Make smaller…
      const mediaSize = Object.keys(assets).reduce((sum, name) => sum + String(assets[name]).length, 0);
      const rows = Object.keys(assets).map(name => ({ name, size: String(assets[name]).length })).sort((a, b) => b.size - a.size);
      const fontsRow = fontsText.length ? { name: '', size: fontsText.length, fonts: true } : null;
      const list = missing.map(name => this.missingRowHtml(name, uses, scenesNow)).join('') + rows.concat(fontsRow ? [fontsRow] : []).sort((a, b) => b.size - a.size).map(row => row.fonts ?
        '<li class="media-row is-fonts"><span class="media-thumb" aria-hidden="true"><span class="media-icon">Aa</span></span><div class="media-text"><b class="media-name">' + escapeHtml(ui('media.fonts')) + '</b>' +
        '<span class="media-meta">' + escapeHtml(ui('media.fontsMeta', { count: fontFamilies.size, size: this.kilobytes(row.size) })) + '</span></div></li>' : this.fileRowHtml(row, assets, uses, sameAs, scenesNow)).join('');
      this.grid.innerHTML = '<div class="media-box">' +
        '<p class="media-summary"><b class="media-total">' + escapeHtml(ui('media.total', { size: '…' })) + '</b><span>' + escapeHtml(ui('media.parts', { size: this.megabytes(mediaSize), count: rows.length, fonts: this.megabytes(fontsText.length) })) + '</span></p>' +
        '<div class="editor-buttons media-actions">' +
        (merges.length ? '<button type="button" class="media-merge" title="' + escapeHtml(ui('media.mergeTooltip')) + '">' + escapeHtml(ui('media.merge', { count: merges.length })) + '</button>' : '') +
        (unused.length ? '<button type="button" class="media-remove" title="' + escapeHtml(ui('media.removeTooltip')) + '">' + escapeHtml(ui('media.remove', { count: unused.length })) + '</button>' : '') +
        (shrinkable ? '<button type="button" class="media-shrink" title="' + escapeHtml(ui('media.shrinkTooltip')) + '">' + escapeHtml(ui('media.shrink', { count: shrinkable })) + '</button>' : '') + '</div>' +
        (blocksRead ? '' : '<p class="editor-note is-warning">' + escapeHtml(ui('media.blocksUnread')) + '</p>') +
        (missing.length ? '<p class="editor-note is-warning">' + escapeHtml(ui('media.missingNote', { count: missing.length })) + '</p>' : '') +
        (rows.length || missing.length ? '<p class="editor-note is-tip">' + escapeHtml(ui('media.intro')) + '</p>' : emptyState('media', 'media.noneTitle', 'media.none')) +
        '<ul class="media-list">' + list + '</ul>' + this.creditsHtml(scenesNow) + '</div>';
      const box = this.grid.querySelector('.media-box');
      this.wireList(box, assets);
    },
    /** The "used on" parts of a file row: its slide buttons, the logo, layouts, blocks and other places. */
    placesHtml(use, scenesNow, missing) {
      const place = key => '<span class="media-place">' + escapeHtml(ui(key)) + '</span>';
      return [this.slideButtons(use, scenesNow, missing), use.logo ? place('media.logo') : '', use.templates ? place('media.layouts') : '', use.blocks ? place('media.blocks') : '', use.elsewhere ? place('media.elsewhere') : ''].filter(Boolean).join('');
    },
    /** One row of the file list: thumbnail place, name, kind and size, where it is used, flags and Replace. */
    fileRowHtml({ name, size }, assets, uses, sameAs, scenesNow) {
      const { kind, format } = this.kindOf(assets[name]);
      const use = uses.get(name);
      const icon = kind === 'video' ? '▶' : kind === 'audio' ? '♪' : kind === 'image' ? '' : '•';
      const where = this.placesHtml(use, scenesNow);
      return '<li class="media-row" data-name="' + escapeHtml(name) + '">' +
        '<span class="media-thumb" aria-hidden="true">' + (kind === 'image' ? '<canvas width="288" height="192"></canvas>' : '<span class="media-icon">' + icon + '</span>') + '</span>' +
        '<div class="media-text"><b class="media-name">' + escapeHtml(name) + '</b>' +
        '<span class="media-meta">' + escapeHtml(ui('media.kind_' + kind) + (format ? ' · ' + format : '') + ' · ' + this.kilobytes(size)) + '</span>' +
        (where ? '<span class="media-uses"><span>' + escapeHtml(ui('media.usedOn')) + '</span>' + where + '</span>' : '') +
        (this.isUnused(use) && this.blocksRead() ? '<span class="media-flag is-unused">' + escapeHtml(ui('media.unused')) + '</span>' : '') +
        (sameAs.has(name) ? '<span class="media-flag is-same">' + escapeHtml(ui('media.sameAs', { name: sameAs.get(name) })) + '</span>' : '') + '</div>' +
        (!/^data:text\/vtt/i.test(String(assets[name])) && (use.slides.length || use.logo) ? '<button type="button" class="media-replace" title="' + escapeHtml(ui('media.replaceTooltip')) + '">' + escapeHtml(ui('media.replace')) + '</button>' : '') + '</li>';
    },
    /** A file the slides name that is not in the presentation: its own row, each occurrence linked to its slide, and Relink… */
    missingRowHtml(name, uses, scenesNow) {
      const use = uses.get(name);
      const where = this.placesHtml(use, scenesNow, true);
      return '<li class="media-row is-missing" data-name="' + escapeHtml(name) + '">' +
        '<span class="media-thumb" aria-hidden="true"><span class="media-icon">⚠</span></span>' +
        '<div class="media-text"><b class="media-name">' + escapeHtml(name) + '</b>' +
        '<span class="media-flag is-missing">' + escapeHtml(ui('media.missingFlag')) + '</span>' +
        (where ? '<span class="media-uses"><span>' + escapeHtml(ui('media.usedOn')) + '</span>' + where + '</span>' : '') + '</div>' +
        '<button type="button" class="media-relink" title="' + escapeHtml(ui('media.relinkTooltip')) + '">' + escapeHtml(ui('media.relink')) + '</button></li>';
    },
    /** The Credits entry: the credit of every picture and icon that has one, with the numbers of its slides; '' when there are none. */
    creditsHtml(scenesNow) {
      const credits = pictureCreditsOf(scenesNow);
      if (!credits.length) return '';
      return '<details class="media-credits"><summary>' + escapeHtml(ui('media.credits', { count: credits.length })) + '</summary><p class="editor-note is-tip">' + escapeHtml(ui('media.creditsNote')) + '</p><ul>' +
        credits.map(credit => '<li>' + creditHtml(credit.text) + ' (' + credit.slides.map(index => index + 1).join(', ') + ')</li>').join('') + '</ul></details>';
    },
    /** The drawn list comes alive: its clicks, the file's size as Save writes it (worked out just after), the thumbnails of the rows on screen. */
    wireList(box, assets) {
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

    /** A click in the media window: go to a slide, relink, replace, merge copies, remove unused files, shrink. */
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
      const found = assetRefsOf(canvasScene).filter(ref => ref.name === name).map(ref => ref.element);
      const target = found[Math.min(nth || 0, found.length - 1)];   // (the nth place on that slide)
      if (target && target !== canvasScene) { editorCanvas.selectElement(target); editor.panelTab = 'element'; editor.renderPanel(); }
    },
    /** Every element on the slides and the logo that names `from` names `to` instead; returns how many. */
    repoint(from, to) {
      let count = 0;
      const stageElement = editor.modelStage();
      assetRefsOf(stageElement).forEach(({ name, attribute, element }) => {
        if (name !== from) return;
        element.setAttribute(attribute, to);
        if (attribute === 'data-asset') element.removeAttribute('src');   // (the canvas and the page put the file in from the name)
        if (attribute === 'data-asset-poster') element.removeAttribute('poster');
        let top = element;
        while (top.parentElement && top.parentElement !== stageElement) top = top.parentElement;
        editor.changedNodes.add(top);   // (the undo step reads this slide again)
        count++;
      });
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
    /** Merges copies of the same file into one (one undo step) and says how many. */
    mergeDuplicates() {
      if (!this.blocksRead()) { showToast(ui('media.blocksUnread')); return; }
      const merged = this.change(ui('media.historyMerge'), () => {
        const { assets, uses, groups } = this.scan();
        const pairs = this.mergeable(groups, uses);
        pairs.forEach(([name, keeper]) => {
          this.repoint(name, keeper);
          if (!uses.get(name).templates && !uses.get(name).elsewhere) delete assets[name];   // (a layout of + New slide still names it: it stays for that)
        });
        writeAssetsOf(editor.model, assets);
        return pairs.length;
      });
      showToast(ui('media.merged' + (merged === 1 ? 'One' : ''), { count: merged }));
    },
    /** Removes the files nothing uses (one undo step) and says how many. */
    removeUnused() {
      if (!this.blocksRead()) { showToast(ui('media.blocksUnread')); return; }
      const removed = this.change(ui('media.historyRemove'), () => {
        const { assets, uses } = this.scan();
        const names = Object.keys(assets).filter(name => this.isUnused(uses.get(name)));
        names.forEach(name => { delete assets[name]; });
        writeAssetsOf(editor.model, assets);
        return names.length;
      });
      showToast(ui('media.removed' + (removed === 1 ? 'One' : ''), { count: removed }));
    },
    /** A chosen media file's type: the browser's, else (none, or not a media type) from its name. */
    typeOfFile(file) {
      const type = String(file.type).toLowerCase();
      if (/^(image|video|audio)\//.test(type)) return type;
      const ending = (/\.([a-z0-9]+)$/i.exec(file.name || '') || [])[1];
      const types = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml', mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime',
        mp3: 'audio/mpeg', m4a: 'audio/x-m4a', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', aac: 'audio/aac' };
      return types[String(ending).toLowerCase()] || type;
    },
    /** `dataUrl` read from a file the browser gave no media type, with `type` in its place. */
    withType(dataUrl, type) { return type ? String(dataUrl).replace(/^data:(?:application\/octet-stream)?(?=[;,])/, 'data:' + type) : dataUrl; },
    /** Replace everywhere…: a file of the same kind is chosen; every place that uses this file shows it (one undo step). */
    pickReplacement(name) {
      if (/^data:text\/vtt/i.test(String(editor.modelAssets()[name]))) return;   // (captions are replaced with Captions… on their video, not as a picture)
      const { kind } = this.kindOf(editor.modelAssets()[name]);
      const accept = kind === 'other' ? '' : kind + '/*';
      editorCanvas.pickFile(accept, file => {
        const type = this.typeOfFile(file);
        if (accept && !type.startsWith(kind + '/')) { showToast(ui('media.wrongKind', { kind: ui('media.kind_' + kind) })); return; }
        editorCanvas.readFile(file, dataUrl => this.replaceEverywhere(name, this.withType(dataUrl, type)), { kind: 'replace-everywhere', name });
      });
    },
    /** Relink…: a file is chosen for a name the slides use that has no file; every place that names it shows the file (one undo step). */
    pickRelink(name) {
      const kinds = Array.from(this.scan().uses.get(name).kinds);
      const kind = kinds.length === 1 ? kinds[0] : '';   // (a name used as picture and as video: any file)
      const accept = kind ? kind + '/*' : 'image/*,video/*,audio/*';
      editorCanvas.pickFile(accept, file => {
        const type = this.typeOfFile(file);
        if (kind && !type.startsWith(kind + '/')) { showToast(ui('media.wrongKind', { kind: ui('media.kind_' + kind) })); return; }
        editorCanvas.readFile(file, dataUrl => this.relink(name, this.withType(dataUrl, type)), { kind: 'relink', name });
      });
    },
    /** The file is kept under the missing name itself, so every reference (slides, logo, layouts of + New slide) is whole again with no markup changed. */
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
    /** Replaces the file `name` with `dataUrl` everywhere it is used (one undo step) and says in how many places. A narration sound is measured first: its length changes with it. */
    replaceEverywhere(name, dataUrl) {
      const now = this.scan();
      if (!now.uses.get(name) || !now.assets[name]) return;   // (gone while the new file was read: nothing to replace, no undo step)
      return /^data:audio\//.test(now.assets[name]) ? editorNarration.measure(dataUrl).then(length => this.replaceNow(name, dataUrl, length)) : this.replaceNow(name, dataUrl);
    },
    /** The captions and click times of a narration belong to its old sound: they go, and the new length is kept (`length`: of the new sound). */
    forgetTake(name, length) {
      const dropped = [];
      assetRefsOf(editor.modelStage()).forEach(({ name: used, attribute, element }) => {
        if (used !== name || !/^data-narration(?!-captions)/.test(attribute)) return;
        const code = attribute.slice('data-narration'.length), captions = element.getAttribute('data-narration-captions' + code);
        if (captions) dropped.push(captions);
        element.removeAttribute('data-narration-captions' + code);
        element.removeAttribute('data-narration-steps' + code);
        element.setAttribute('data-narration-length' + code, String(length));
        editor.changedNodes.add(element);
      });
      return dropped;
    },
    /** The work of replaceEverywhere. */
    replaceNow(name, dataUrl, length) {
      if (!hasOwn(this.scan().assets, name)) return;   // (gone while its length was read)
      const places = this.change(ui('media.historyReplace'), () => {
        const { assets, uses } = this.scan();
        const use = uses.get(name);
        const extensionOf = text => ((/^data:[a-z]+\/([a-z0-9.+-]+)/i.exec(text) || [])[1] || '').toLowerCase();
        let count = use.slides.length + (use.logo ? 1 : 0);
        const dropped = length === undefined ? [] : this.forgetTake(name, length);
        if (!use.templates && !use.elsewhere && extensionOf(assets[name]) === extensionOf(dataUrl)) {
          assets[name] = dataUrl;   // the same name, the new data: every use shows it
          this.repoint(name, name);   // (no new name: only the stale copies of the old file go from the slides)
        } else {
          const newName = addAsset(assets, dataUrl, name.replace(/^img\//, '').replace(/\.[^.]+$/, '') + '-new');
          count = this.repoint(name, newName);
          if (!use.templates && !use.elsewhere && this.blocksRead()) delete assets[name];
        }
        dropped.forEach(captions => { if (this.blocksRead() && !editorNarration.stillUsed(captions)) delete assets[captions]; });
        if (length !== undefined) editorNarration.peaks = {};   // (the waveform is read again)
        writeAssetsOf(editor.model, assets);
        return count;
      });
      showToast(ui('media.replaced' + (places === 1 ? 'One' : ''), { name, count: places }));
    },
  };
