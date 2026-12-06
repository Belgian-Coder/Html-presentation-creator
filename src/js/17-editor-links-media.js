//@ Section 17: linkMap, mediaInventory, editorReview (links, pictures and media, review copies).
//@ uses: editor, escapeHtml, showToast, editorCanvas, editorRoutes, writeAssetsOf, deck, assetRefsOf, slideRefs, djb2 (from 17-editor-core, 03-helpers, 03c-interface, 18-editor-canvas, 17-editor-routes, 15-images, 02-state)
//@ where: editor-only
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
      editor.modelScenes().forEach(scene => slideRefs([scene]).filter(ref => ref.attribute !== 'data-branch' && ref.attribute !== 'data-rejoin' && !ref.node.closest('.speaker-notes')).forEach(({ node: element, attribute, target }) => {
        const words = (element.querySelector('b, strong, h3') || element).textContent.replace(/\s+/g, ' ').trim();
        const label = words.length > 48 ? words.slice(0, 46) + '…' : words;
        const kind = attribute === 'data-until' ? 'until' : attribute === 'href' ? 'text' : element.matches('.agenda-item') ? 'agenda' : 'link';
        rows.push({ scene, element, kind, field: attribute, target, label });
      }));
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
    /** Opens the links window. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('linkmap.title'), { done: true, icon: 'link' });
      this.grid = dialog.querySelector('.editor-template-grid');
      this.fixing = -1;
      this.render();
    },
    /** True while the links window is open. */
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
        emptyState('link', 'linkmap.noneTitle', 'linkmap.none')) + '</div>';
      const box = this.grid.querySelector('.linkmap-box');
      box.addEventListener('click', event => this.onClick(event));
      const select = box.querySelector('.linkmap-version');
      if (select) select.addEventListener('change', () => { this.version = select.value; this.fixing = -1; this.render(); });
      const open = box.querySelector('.linkmap-pick');
      if (open) open.focus({ preventScroll: false });
    },
    /** A click in a link's row: Fix (choose another slide), Cancel, Use the slide chosen, or Go to the link. */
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
    grid: null,        // the window's content while it is open
    observer: null,    // draws the thumbnails that come into view

    /** "34 KB" (a file), "4.2 MB" (the whole file). */
    kilobytes(size) { return Math.max(1, Math.round(size / 1024)).toLocaleString() + ' KB'; },
    /** A size in MB (from 1 MB) or else in KB. */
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
    /** What kind of file an element wants from its asset attribute: 'image', 'video', 'audio' or '' (any). */
    expectedKind(element, attribute) {
      if (/^data-narration-captions(-|$)/.test(attribute)) return '';   // (its captions, in any language: round 171)
      if (/^data-narration(-|$)/.test(attribute)) return 'audio';   // (a slide's narration, round 24B)
      if (attribute === 'data-background-video') return 'video';   // (a slide's background clip, round 163)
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
          '<span class="media-thumb" aria-hidden="true">' + (kind === 'image' ? '<canvas width="288" height="192"></canvas>' : '<span class="media-icon">' + icon + '</span>') + '</span>' +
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
        (rows.length || missing.length ? '<p class="editor-note is-tip">' + escapeHtml(ui('media.intro')) + '</p>' : emptyState('media', 'media.noneTitle', 'media.none')) +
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
      showToast(ui('media.merged' + (merged === 1 ? 'One' : ''), { count: merged }));
    },
    /** Removes the files nothing uses (one undo step) and says how many. */
    removeUnused() {
      const removed = this.change(ui('media.historyRemove'), () => {
        const { assets, uses } = this.scan();
        const names = Object.keys(assets).filter(name => this.isUnused(uses.get(name)));
        names.forEach(name => { delete assets[name]; });
        writeAssetsOf(editor.model, assets);
        return names.length;
      });
      showToast(ui('media.removed' + (removed === 1 ? 'One' : ''), { count: removed }));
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
    /** Replaces the file `name` with `dataUrl` everywhere it is used (one undo step) and says in how many places. */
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
      showToast(ui('media.replaced' + (places === 1 ? 'One' : ''), { name, count: places }));
    },
  };
  /* ---- Review copies (round 23B; the reviewer's side is reviewMode, section 22b) ----
     Save a copy for review: a copy without editor, presenter view and speaker notes, marked data-review. Import review
     comments…: the .json a reviewer downloaded. Each comment becomes an editor note (data-editor-note, the "Comment" field
     of the Element tab) on the element it names, or on the slide's first heading when that element is gone, written
     "[Name · when] text" after any note already there. The ids of the comments added are kept on that element (data-review-ids),
     so the same file imported again adds nothing twice. One undo step. */
  const editorReview = {
    /** Save a copy for review…: asks where to put the file, like the other copies to share. The review ids must reach this file on
        disk too (a comment finds its element by them): when this file has unsaved changes, the message asks to save it, with a button. */
    async exportCopy() {
      editorCanvas.finishTyping();
      editor.asOneStep(ui('cmd.reviewCopy').replace(/…$/, ''), () => this.ensureIds());   // (the ids it writes are one undo step: Undo takes them off again)
      const name = currentFileName().replace(/\.html?$/i, '') + '-review.html';
      if (!(await editor.writeNewFile(name, editor.serialize({ review: true }), true))) return;
      if (editor.dirty) showToast(ui('editor.reviewCopySaveFile'), null, { label: ui('editor.reviewCopySaveNow'), run: () => editor.save() });   // (the button's click lets the browser ask where to save, when it must)
      else showToast(ui('editor.reviewCopyNext'));
    },
    /** Import review comments…: reads a reviewer's comments file. */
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
      if (touched) { editor.changed(); editor.renderAll(); }   // (the ids belong to the file, not to an edit: no undo step, so Undo never takes them from the comments that use them; the canvas is drawn again so that what is typed on it keeps them)
      return touched;
    },
    /** What belongs to one element and its place in the file, not to a copy of it: review ids and comments (one list). */
    OWN_MARKS: ['data-rid', 'data-review-ids', 'data-editor-note', 'data-editor-note-done'],
    /** Takes the review ids and comments off a copy and everything inside it: a duplicate, a paste, a copy to other slides or a block
        master or use starts without them (new ids come from ensureIds). */
    stripIds(copy) {
      [copy].concat(Array.from(copy.querySelectorAll(this.OWN_MARKS.map(name => '[' + name + ']').join(',')))).forEach(node => this.OWN_MARKS.forEach(name => node.removeAttribute(name)));
    },
    /** A short code of a text (for a comment that came without an id). */
    codeOf(text) {
      return djb2(text).toString(36);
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
      const touched = new Set();   // (the elements that got a comment: the Comments tab marks them New)
      try {
        editor.edit(() => fresh.forEach(({ id, scene, comment, text }) => {
          const { element, placed } = this.placeFor(scene, comment);
          if (!placed && comment.target) unplaced++;   // (a comment of the whole slide has no element to lose)
          const note = (element.getAttribute('data-editor-note') || '').trim();
          const at = new Date(comment.at), when = isNaN(at) ? '' : at.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(/[\]·]/g, '');   // (who and when: "[Ana · 2 Dec, 14:05] text")
          element.setAttribute('data-editor-note', (note ? note + '\n' : '') + '[' + name + (when ? ' · ' + when : '') + '] ' + (!placed && comment.target ? ui('editor.reviewUnplaced') + ' ' : '') + text);
          element.setAttribute('data-review-ids', ((element.getAttribute('data-review-ids') || '') + ' ' + id).trim());
          editor.changedNodes.add(scene);
          touched.add(element);
        }));
      } finally { editor.nextLabel = null; }
      editorComments.showImported(touched);
      showToast([ui('editor.reviewImported', { count: fresh.length, name }), unplaced ? ui('editor.reviewUnplacedCount', { count: unplaced }) : '', skipped ? ui('editor.reviewSkipped', { count: skipped }) : ''].filter(Boolean).join(' '));
      return { added: fresh.length, skipped, unplaced, name };
    },
  };

