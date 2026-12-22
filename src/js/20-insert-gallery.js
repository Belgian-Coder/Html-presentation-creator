//@ Section 20: editorInsert, the + Insert gallery: tabs (Blocks, Shapes, Icons), a tile per kind with a small live picture of the real block, a ghost on the slide where it will land, and dragging a tile onto the slide.
//@ uses: editorBlocks, emptyState, editorGallery, editorLayers, editorCanvas, editorTools, editorIcons, editorTouch, editor, galleryTileHtml, uiIcon, escapeHtml, ui, CONFIG, INSERT_GROUPS, SHAPE_GROUPS, SHAPES, PLACEHOLDER_IMAGE, smartPlace (from 19c-blocks, 20-editor-gallery, 20-editor-extras, 18-editor-canvas, 19-tools-animations-2, 19b-icon-library, 17-editor-core-editor, 03c-interface, 03b-icons, 03-helpers, 04-texts, 01-config, 19-tools-animations, 20f-editor-touch-start, 20e-editor-smart-place)
//@ where: editor-only
  /* ===========================================================================
     + INSERT GALLERY: opened by + Insert (the bar) as the gallery pane (editorGallery.open). Three tabs:
       Blocks: every block kind in groups; its tile is the real block (editorCanvas.blockHtml) drawn small and zoomed to fit;
       Shapes: the shapes in categories (SHAPE_GROUPS), each drawn;
       Icons: the library's icons last used and a few popular ones; "Icon library" opens the whole window (19b).
     The pointer (or the keyboard) on a tile shows a dashed ghost on the slide where the block will land (the canvas' drop box);
     a mouse press on a tile and a move drags it onto the slide, and it lands where it is let go.
     =========================================================================== */
  const editorInsert = {
    TABS: ['blocks', 'shapes', 'icons'],
    POPULAR_ICONS: ['rocket', 'lightbulb', 'target', 'trending-up', 'zap', 'shield-check', 'users', 'settings', 'message-circle', 'package', 'compass', 'wrench', 'heart', 'star', 'globe', 'clock', 'circle-check', 'trophy', 'sparkles', 'brain'],
    TEXT_KINDS: ['heading', 'text', 'eyebrow', 'quote', 'list'],   // (drawn as wide as their words, not as the whole column)
    tab: 'blocks',

    /** The full name of a kind ("Icon (a symbol in a round badge)") and the short one a tile shows ("Icon"). */
    fullName(kind) { return ui('editor.block' + kind.replace(/^./, c => c.toUpperCase())); },
    /** The short name of a block for its tile (without the words in brackets). */
    shortName(kind) {
      const [, main, extra] = this.fullName(kind).match(/^(.*?)\s*(?:\((.*)\))?\s*…?$/) || [, this.fullName(kind), ''];
      return kind === 'eyebrow' && extra ? extra.replace(/^./, c => c.toUpperCase()) : main;
    },
    /** One tile; its picture is made when its tab shows (mountPreviews). */
    tile(kind, demo) {
      return editorGallery.tile({ attrs: 'data-action="insert-kind" data-kind="' + kind + '"', name: this.shortName(kind), current: null, preview: 'k:' + kind,
        demo: demo || '<span class="editor-thumb insert-preview" data-kind="' + kind + '"><span class="editor-thumb-stage"></span></span>' });
    },
    /** The tile of a shape. */
    shapeTile(kind) { return this.tile(kind, '<span class="gallery-demo insert-shape" aria-hidden="true"><svg viewBox="0 0 100 100">' + SHAPES[kind] + '</svg></span>'); },
    /** The tile of an icon, named after it. */
    iconTile(name) {
      return editorGallery.tile({ attrs: 'data-action="insert-icon" data-icon="' + name + '"', name: name.replace(/-/g, ' ').replace(/^./, letter => letter.toUpperCase()), current: null, preview: 'k:icon-art', demo: '<span class="gallery-demo insert-icon-pick" aria-hidden="true">' + editorIcons.lucideSvg(name) + '</span>' });
    },
    /** The "Your blocks" group: a live tile per reusable block (editorBlocks), or an empty state saying how to make one. */
    ownBlocksHtml() {
      const names = editorBlocks.list().map(entry => entry.name);
      const tiles = names.map(name => editorGallery.tile({ attrs: 'data-action="insert-block" data-name="' + escapeHtml(name) + '"', name, current: null, preview: 'k:block', demo: editorBlocks.previewHtml(name) })).join('');
      return { found: names.length > 0, html: editorGallery.group(ui('editor.insertYourBlocks'), names.length ? tiles : emptyState('blocks', 'block.emptyTitle', 'block.empty'), 4) };
    },
    /** The tab's panes: every group of kinds as a headed set of tiles. */
    paneHtml(name) {
      const group = (label, tiles, columns) => editorGallery.group(ui(label), tiles, columns);
      if (name === 'blocks') {
        const kinds = INSERT_GROUPS.map(([label, kinds]) => group(label, kinds.map(kind => this.tile(kind)).join(''), 4)).join(''), own = this.ownBlocksHtml();
        return own.found ? own.html + kinds : kinds + own.html;   // (your blocks first when there are some)
      }
      if (name === 'shapes') return SHAPE_GROUPS.map(([label, kinds]) => group(label, kinds.map(kind => this.shapeTile(kind)).join(''), 5)).join('');
      const library = editorIcons.load(), known = names => names.filter(item => library[item]);
      const all = this.tile('icon-art', '<span class="gallery-demo insert-icon-pick is-all" aria-hidden="true">' + known(this.POPULAR_ICONS.slice(0, 4)).map(item => editorIcons.lucideSvg(item)).join('') + '</span>');
      const recent = known(editorIcons.recent);
      return group('editor.insertGroupIcons', all + known(this.POPULAR_ICONS).slice(0, 11).map(item => this.iconTile(item)).join(''), 6) +
        (recent.length ? group('editor.insertRecentIcons', recent.slice(0, 12).map(item => this.iconTile(item)).join(''), 6) : '');
    },

    /** + Insert pressed: the gallery pane under the button. */
    open(button) {
      if (editorTouch.compact) editorTouch.closeDock('left');   // (a phone: the slide drawer makes way for the gallery)
      const tabs = this.TABS.map(name => '<button type="button" role="tab" data-action="insert-tab" data-tab="' + name + '" aria-selected="' + (name === this.tab) + '">' + escapeHtml(ui('editor.insertTab' + name.replace(/^./, c => c.toUpperCase()))) + '</button>').join('');
      const panes = this.TABS.map(name => '<div class="insert-pane" data-insert-pane="' + name + '"' + (name === this.tab ? '' : ' hidden') + '>' + this.paneHtml(name) + '</div>').join('');
      const heading = '<p class="editor-menu-heading">' + escapeHtml(ui(editorCanvas.insertAnchor() ? 'editor.insertAfter' : editorTouch.compact ? 'editor.insertAddToSlide' : 'editor.insertAtEnd')) + '</p>';
      const newSlide = editorTouch.compact ? '<button type="button" class="insert-new-slide" data-action="insert-new-slide">' + uiIcon('plus') + '<span>' + escapeHtml(ui('editor.insertNewSlideAfter')) + '</span></button>' : '';   // (a phone: + here is blocks, so the real New slide is one tap away, above what is added to the slide)
      editorGallery.open(button, 'editor-insert-menu', newSlide + heading +
        '<div class="editor-segments insert-tabs" role="tablist" aria-label="' + escapeHtml(ui('editor.insertTabsLabel')) + '">' + tabs + '</div>' +
        '<input type="search" class="insert-search" autocomplete="off" placeholder="' + escapeHtml(ui('editor.insertSearch')) + '" aria-label="' + escapeHtml(ui('editor.insertSearchLabel')) + '">' + panes +
        '<p class="editor-note insert-none" role="status" hidden>' + escapeHtml(ui('editor.insertNone')) + '</p><p class="editor-note insert-tip">' + escapeHtml(ui(editorTouch.on ? 'editor.insertTapTip' : 'editor.insertDragTip')) + '</p>',
        tile => this.showGhost(tile.dataset.preview.slice(2), undefined, undefined, tile.dataset.name));
      const list = editorLayers.historyList;
      if (!list) return;
      placeSegmentMark(list.querySelector('.insert-tabs'));
      const pane = list.querySelector('.insert-pane:not([hidden])');
      this.mountPreviews(pane);
      pane.querySelector('.gallery-tile').focus();   // (the first tile has the keyboard, without its ghost)
      editorGallery.stopHover();
      list.addEventListener('pointerdown', event => this.startDrag(event));
      list.querySelector('.insert-search').addEventListener('input', event => this.search(event.target.value));
    },
    /** The search box typed in: only the tiles whose name has every typed word stay (in all three tabs); the tab shows the first one with a match when its own has none. */
    search(text) {
      const list = editorLayers.historyList;
      if (!list) return;
      const words = text.toLowerCase().split(/\s+/).filter(Boolean);
      const found = {};
      list.querySelectorAll('[data-insert-pane]').forEach(pane => {
        let count = 0;
        pane.querySelectorAll('.gallery-tile').forEach(tile => {
          const name = (tile.title + ' ' + (tile.dataset.kind || tile.dataset.icon || '')).toLowerCase(), show = words.every(word => name.includes(word));
          tile.hidden = !show; if (show) count++;
        });
        pane.querySelectorAll('.gallery-group').forEach(group => { group.hidden = !group.querySelector('.gallery-tile:not([hidden])'); });
        found[pane.dataset.insertPane] = count;
      });
      const total = Object.values(found).reduce((sum, count) => sum + count, 0);
      list.querySelector('.insert-none').hidden = !words.length || total > 0;
      if (words.length && !found[this.tab] && total) this.showTab(this.TABS.find(name => found[name]), true);
      this.mountPreviews(list.querySelector('[data-insert-pane="' + this.tab + '"]'));
    },
    /** A tab was pressed. */
    showTab(name, keepFocus) {
      const list = editorLayers.historyList;
      if (!list) return;
      this.tab = name;
      list.querySelectorAll('[data-insert-pane]').forEach(pane => { pane.hidden = pane.dataset.insertPane !== name; });
      list.querySelectorAll('[data-action="insert-tab"]').forEach(button => { button.setAttribute('aria-selected', String(button.dataset.tab === name)); if (button.dataset.tab === name && !keepFocus) button.focus(); });   // (the keyboard stays on the tab)
      placeSegmentMark(list.querySelector('.insert-tabs'));
      this.mountPreviews(list.querySelector('[data-insert-pane="' + name + '"]'));
    },

    /** The real blocks drawn on the tiles of a pane: each tile is drawn once, when it comes on screen (a small slide holding the block, zoomed so the block fills the tile). */
    mountPreviews(pane) {
      const assets = Object.assign({}, editor.modelAssets(), { 'img/placeholder.svg': PLACEHOLDER_IMAGE });
      const seen = new IntersectionObserver(entries => {   // (the tiles that came into view: all copies added first, then all sizes read, then all moved)
        const boxes = entries.filter(entry => entry.isIntersecting).map(entry => entry.target);
        boxes.forEach(box => seen.unobserve(box));
        const drawn = boxes.filter(box => this.drawPreview(box, assets));
        const menu = pane.closest('.editor-insert-menu');
        Promise.allSettled(menu ? menu.getAnimations().map(animation => animation.finished) : []).then(() => this.fitPreviews(drawn));   // (the menu's opening animation scales it: sizes read before it ends are too small)
      });
      if (pane.previewObserver) pane.previewObserver.disconnect();   // (a search or tab press: one watcher per pane)
      pane.previewObserver = seen;
      pane.querySelectorAll('.insert-preview:not(.is-drawn)').forEach(box => seen.observe(box));
    },
    /** One tile's picture, not yet placed; true when there is one to place (fitPreviews). */
    drawPreview(box, assets) {
      if (box.classList.contains('is-drawn')) return false;
      box.classList.add('is-drawn');
      const html = box.dataset.blockName ? editorBlocks.masterHtml(box.dataset.blockName) : editorCanvas.blockHtml(box.dataset.kind), stage = box.firstElementChild;
      if (!html) return false;
      const template = document.createElement('template');
      template.innerHTML = '<section class="scene" data-name="insert-preview">' + (/\bis-free\b/.test(html) ? html : '<div class="content">' + html + '</div>') + '</section>';
      if (!box.dataset.blockName) editor.translateSamples(template.content, editorLanguages.originalCode());   // (the tile shows the words the block gets)
      stage.appendChild(editorCanvas.stillCopyOf(template.content.firstElementChild, assets));
      const root = stage.querySelector('.content > *, .scene > .is-free');
      box.classList.toggle('is-text', this.TEXT_KINDS.includes(box.dataset.kind) || !!(root && root.matches('h1, h2, h3, h4, p, ul, ol, blockquote')));
      if (box.dataset.blockName && root && !box.classList.contains('is-text') && !root.matches('.is-free')) root.style.maxWidth = CONFIG.stage.width / 3 + 'px';   // (a card made reusable: drawn a card wide, not a slide wide, so its words can be read)
      return true;
    },
    /** In each tile the stage is moved and scaled so the block (the first one on the small slide) is in the middle of the tile. */
    fitPreviews(boxes) {
      const items = boxes.map(box => ({ box, stage: box.firstElementChild, base: box.clientWidth / CONFIG.stage.width }));
      items.forEach(item => { item.block = item.stage.querySelector('.content > *, .scene > .is-free'); if (item.block && item.base) item.stage.style.transform = 'scale(' + item.base + ')'; });
      items.forEach(item => { if (item.block && item.base) { item.at = item.stage.getBoundingClientRect(); item.found = item.block.getBoundingClientRect(); } });
      items.forEach(({ box, stage, base, at, found }) => {
        if (!at) return;
        const height = box.clientHeight, left = (found.left - at.left) / base, top = (found.top - at.top) / base, width = found.width / base, tall = found.height / base;
        const scale = Math.min(box.clientWidth * .84 / width, height * .74 / tall, .8);
        stage.style.transform = 'translate(' + (box.clientWidth / 2 - (left + width / 2) * scale) + 'px, ' + (height / 2 - (top + tall / 2) * scale) + 'px) scale(' + scale + ')';
      });
    },

    /* ---- Where it will land ---- */
    /** The place a new block of `kind` takes, in slide pixels: a free kind at the middle or at `at`, a block in the layout in a slot after `anchor`
        (undefined: where Insert puts it; null: at the end of the slide). */
    placeOf(kind, at, anchor) {
      const template = document.createElement('template');
      template.innerHTML = editorTools.freeBlockHtml(kind === 'icon-art' ? 'icon' : kind, at);   // (an icon of the library: about as large as the round badge)
      const free = template.content.firstElementChild, scene = editorCanvas.scene;
      if (free) {
        const px = name => parseFloat(free.style.getPropertyValue(name)), spot = !at && px('--h') > 0 && free.matches('.shape, .icon-badge, .icon-art') ? smartPlace.spotFor(null, { width: px('--w'), height: px('--h') }) : null;   // (round 249: where smart placement puts it)
        return spot ? { left: spot.x, top: spot.y, width: spot.width, height: spot.height } : { left: px('--x'), top: px('--y'), width: px('--w'), height: px('--h') || 60 };
      }
      const content = scene.querySelector(':scope > .content') || scene, after = anchor === undefined ? editorCanvas.insertAnchor() : anchor;
      const last = after || Array.from(content.children).filter(child => !editorCanvas.isFree(child) && !child.matches('.speaker-notes, script, style') && child.getClientRects().length).pop();
      const box = editorCanvas.boxInStage(last || content), height = 70;
      return { left: box.left, top: Math.min(last ? box.top + box.height + 10 : box.top, CONFIG.stage.height - height - 10), width: box.width, height };
    },
    /** A dashed ghost (the canvas' drop box) where the block will land; gives the function that takes it away. */
    showGhost(kind, at, anchor, label) {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay'), box = overlay && overlay.querySelector('.editor-drop-box');
      if (!box || !editorCanvas.scene) return null;
      const place = this.placeOf(kind, at, anchor);
      box.hidden = false;
      Object.assign(box.style, { left: place.left + 'px', top: place.top + 'px', width: place.width + 'px', height: place.height + 'px' });
      box.dataset.label = label || this.shortName(kind);
      return () => { box.hidden = true; };
    },

    /* ---- Dragging a tile onto the slide ---- */
    /** A mouse press on a tile and a move: the gallery makes room and a chip follows the pointer; over the slide the ghost shows where
        it lands; let go there and it is inserted (a block in the layout goes after the block under the pointer). Esc cancels. */
    startDrag(down) {
      const tile = down.target.closest('[data-action="insert-kind"], [data-action="insert-block"]');
      if (!tile || tile.dataset.kind === 'icon-art' || down.pointerType !== 'mouse' || down.button !== 0) return;
      const own = tile.dataset.action === 'insert-block', kind = own ? 'block' : tile.dataset.kind, label = tile.querySelector('.gallery-name').textContent, free = !own && (FREE_TEXTS.includes(kind) || hasOwn(SHAPES, kind));
      let chip = null, stopGhost = null, target = null;
      const underPointer = event => { const under = document.elementFromPoint(event.clientX, event.clientY); return under && editorCanvas.scene && editorCanvas.scene.contains(under) ? under : null; };
      const move = event => {
        if (!chip) {
          if (Math.abs(event.clientX - down.clientX) + Math.abs(event.clientY - down.clientY) < 8) return;
          editorLayers.closeHistory();
          chip = document.createElement('div');
          chip.className = 'insert-chip';
          chip.textContent = label;
          editor.element.append(chip);
          editor.element.classList.add('is-moving');
        }
        chip.style.translate = event.clientX + 14 + 'px ' + (event.clientY + 14) + 'px';
        if (stopGhost) stopGhost();
        const under = underPointer(event), block = under && !free ? editorCanvas.blockOf(under) : null;
        target = under ? { at: editorCanvas.stagePoint(event), block } : null;
        stopGhost = under ? this.showGhost(kind, target.at, free ? undefined : block ? editorCanvas.insertAnchor(block) : null, label) : null;
      };
      const end = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', key, true);
        if (stopGhost) stopGhost();
        if (chip) chip.remove();
        editor.element.classList.remove('is-moving');
      };
      const cancel = () => { target = null; end(); };
      const up = () => {
        const drop = target;
        end();
        if (!chip || !drop) return;
        if (!free) editorCanvas.selectElement(drop.block || null);   // (no block under the pointer: the end of the slide, as the ghost shows)
        if (own) editorBlocks.insert(tile.dataset.name);
        else editorCanvas.insertBlock(kind, drop.at);
      };
      const key = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancel(); } };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', key, true);
    },
  };
