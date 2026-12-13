//@ Section 20: editorLayers methods for grid, snap, pan, distances, every slide, overview, transition preview, logo, history, the pop-up list.
//@ inside: const editorLayers = { ... } (from 20-extras-style-appearance; the object ends here)
//@ uses: editor, stage, editorCanvas, escapeHtml, editorTools, scenes, CONFIG, SHAPES, applyCueState, slideMorph (from 17-editor-core-editor, 02-state, 18-editor-canvas, 03-helpers, 19-tools-animations-2, 01-config, 19-tools-animations, 06-behaviours, 07-components-media, 07-components-agenda-morph)
//@ where: editor-only
    /** Shows the grid on the canvas when it is on. */
    showView() {
      const stage = editor.element && editor.element.querySelector('.editor-stage');
      if (!stage) return;
      stage.classList.toggle('show-grid', this.grid);
      editor.element.querySelector('[data-action="view-grid"]').setAttribute('aria-pressed', String(this.grid));
      editor.element.querySelector('[data-action="view-snap"]').setAttribute('aria-pressed', String(this.snapping));
    },
    /** Changes the grid or snapping (remembered in this browser for this presentation) and shows it. */
    setView(changes) {
      Object.assign(this, changes);
      try { localStorage.setItem(DECK_ID + '-editor.view', JSON.stringify({ grid: this.grid, snapping: this.snapping })); } catch (e) { /* not kept */ }
      this.showView();
    },

    /* ---- Line up a freely placed element in the box it is placed in ---- */
    lineUpHtml(element, disabled) {
      if (editorTools.group.length > 1) return '';   // a group has its own Left / Centre / ... (they line up with each other)
      const button = (edge, label) => '<button data-action="line-up-' + edge + '"' + disabled + ' data-ui="' + label + '"></button>';
      return '<p class="editor-note">' + escapeHtml(ui(this.lineUpOnSlide(element) ? 'editor.lineUpSlide' : 'editor.lineUpBox')) + '</p>' +
        '<div class="editor-buttons">' + button('left', 'editor.alignLeft') + button('centre', 'editor.alignCenter') + button('right', 'editor.alignRight') +
        button('top', 'editor.lineUpTop') + button('middle', 'editor.lineUpMiddle') + button('bottom', 'editor.lineUpBottom') + '</div>';
    },
    /** On the slide: placed on the slide itself, or in its layout column (.content, no box of its own). */
    lineUpOnSlide(element) { return element.parentElement === editorCanvas.scene || element.parentElement.matches('.content'); },
    /** Lines up the selection at `edge` (left, centre, right, top, middle, bottom): several with each other, one on the slide. */
    lineUp(edge) {
      if (editorTools.group.length > 1) { editorTools.alignGroup(edge); return; }   // several: line up with each other
      const element = editorCanvas.selected;
      if (!element || !editorCanvas.isFree(element) || this.refuses([element])) return;
      const box = editorCanvas.boxInStage(element);
      const origin = this.lineUpOnSlide(element) ? { left: 0, top: 0, width: CONFIG.stage.width, height: CONFIG.stage.height } : editorCanvas.freeOrigin(element);
      const dx = { left: origin.left - box.left, centre: origin.left + origin.width / 2 - (box.left + box.width / 2), right: origin.left + origin.width - (box.left + box.width) }[edge] || 0;
      const dy = { top: origin.top - box.top, middle: origin.top + origin.height / 2 - (box.top + box.height / 2), bottom: origin.top + origin.height - (box.top + box.height) }[edge] || 0;
      editorCanvas.change(() => editorTools.shift(element, dx, dy));
      showToast(ui('editor.linedUp_' + edge));   // (what happened, and where)
    },

    /* ---- Pan a zoomed slide: Space + drag, or the middle mouse button ---- */
    scrollArea() { return editor.element.querySelector('.editor-canvas-scroll'); },
    /** True when the canvas is bigger than its window (there is something to pan). */
    canScroll() { const area = this.scrollArea(); return area.scrollWidth > area.clientWidth + 1 || area.scrollHeight > area.clientHeight + 1; },
    /** Space pans only when the keyboard is on the canvas (not on a button, where Space presses it). */
    canPan() {
      const active = document.activeElement;
      const onCanvas = !active || active === document.body || active === editor.element ||
        (editor.element.querySelector('.editor-canvas').contains(active) && !active.isContentEditable && !active.matches('button, input, select, textarea'));
      return onCanvas && this.canScroll();
    },
    /** Space held or let go: the canvas shows it can be panned. */
    setSpace(on) {
      this.spaceHeld = on;
      if (editor.element) editor.element.querySelector('.editor-canvas').classList.toggle('is-pan-ready', on);
    },
    /** Pans the canvas with the middle button, or the left one while Space is held. */
    startPan(event) {
      const area = event.currentTarget;
      if (!(event.button === 1 || (event.button === 0 && this.spaceHeld)) || !this.canScroll()) return;
      event.preventDefault();
      event.stopPropagation();   // no selecting or dragging of elements
      const start = { x: event.clientX, y: event.clientY, left: area.scrollLeft, top: area.scrollTop };
      const canvas = area.parentElement;
      canvas.classList.add('is-panning');
      try { area.setPointerCapture(event.pointerId); } catch (e) { /* the pointer is gone already */ }
      const onMove = moveEvent => {
        area.scrollLeft = start.left - (moveEvent.clientX - start.x);
        area.scrollTop = start.top - (moveEvent.clientY - start.y);
      };
      const onEnd = () => {
        area.removeEventListener('pointermove', onMove);
        area.removeEventListener('pointerup', onEnd);
        area.removeEventListener('pointercancel', onEnd);
        canvas.classList.remove('is-panning');
      };
      area.addEventListener('pointermove', onMove);
      area.addEventListener('pointerup', onEnd);
      area.addEventListener('pointercancel', onEnd);
    },

    /* ---- Distances (hold Alt over another element) ---- */
    /** Lines with the gap in slide pixels between the selection and the element under the pointer (or the slide's edges, when
        the pointer is over the selection itself, the slide, or an element that holds it). event null: hides them. */
    showDistances(event) {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      overlay.querySelectorAll('.editor-distance').forEach(mark => mark.remove());
      const selected = editorCanvas.selected;
      if (!event || !selected || !editorCanvas.scene || !editorCanvas.scene.contains(selected) || editorTools.playStep >= 0) return;
      const under = document.elementFromPoint(event.clientX, event.clientY);
      const target = under && editorCanvas.scene.contains(under) ? editorCanvas.blockOf(under) : null;
      const a = editorCanvas.boxInStage(selected);
      const holds = !target || target === selected || target.contains(selected) || selected.contains(target);
      const b = holds ? (target && target !== selected && target.contains(selected) ? editorCanvas.boxInStage(target) : { left: 0, top: 0, width: CONFIG.stage.width, height: CONFIG.stage.height }) : editorCanvas.boxInStage(target);
      const line = (axis, from, to, at) => {
        const length = Math.abs(to - from);
        if (length < 1) return;
        const mark = document.createElement('div');
        mark.className = 'editor-distance is-' + axis;
        mark.dataset.label = Math.round(length);
        Object.assign(mark.style, axis === 'x' ? { left: Math.min(from, to) + 'px', width: length + 'px', top: at + 'px' } : { top: Math.min(from, to) + 'px', height: length + 'px', left: at + 'px' });
        overlay.appendChild(mark);
      };
      const middleY = a.top + a.height / 2, middleX = a.left + a.width / 2;
      if (holds) {   // inside: to each edge of what holds it
        line('x', b.left, a.left, middleY); line('x', a.left + a.width, b.left + b.width, middleY);
        line('y', b.top, a.top, middleX); line('y', a.top + a.height, b.top + b.height, middleX);
        return;
      }
      // side by side: the gap across and the gap up or down (where they overlap, in the middle of the overlap)
      const overlapY = [Math.max(a.top, b.top), Math.min(a.top + a.height, b.top + b.height)];
      const overlapX = [Math.max(a.left, b.left), Math.min(a.left + a.width, b.left + b.width)];
      const atY = overlapY[1] > overlapY[0] ? (overlapY[0] + overlapY[1]) / 2 : middleY;
      const atX = overlapX[1] > overlapX[0] ? (overlapX[0] + overlapX[1]) / 2 : middleX;
      if (a.left + a.width <= b.left) line('x', a.left + a.width, b.left, atY);
      else if (b.left + b.width <= a.left) line('x', b.left + b.width, a.left, atY);
      if (a.top + a.height <= b.top) line('y', a.top + a.height, b.top, atX);
      else if (b.top + b.height <= a.top) line('y', b.top + b.height, a.top, atX);
    },

    /* ---- Ctrl+drag: a copy stays where the element was ---- */
    /** Copies in front of the dragged elements (so these stay on top); returned to remove them again when nothing moved. */
    leaveCopies(list) {
      return list.map(item => {
        const copy = editorCanvas.freshCopy(item);
        const space = item.previousSibling && item.previousSibling.nodeType === Node.TEXT_NODE && !item.previousSibling.textContent.trim() ? item.previousSibling.cloneNode() : document.createTextNode('\n');
        item.before(copy, space);   // on a line of its own in the file
        return [copy, space];
      }).flat();
    },

    /* ======== SLIDES ======== */

    /* ---- Every slide (Slide tab): this slide's transition or background on all slides, one undo step ---- */
    useOnEverySlide(apply) {
      // only the slides it really changes (tried on a copy of each <section> tag first): no empty undo step, no 'unsaved' for nothing
      // (several slides picked in the slide list: only those)
      const scenes = (editor.pickedSlides() || editor.modelScenes()).filter(scene => {
        if (scene === editor.selected) return false;
        const copy = scene.cloneNode(false);
        apply(copy);
        return copy.outerHTML !== scene.cloneNode(false).outerHTML;
      });
      if (!scenes.length) { showToast(ui(editor.pickedSlides() ? 'editor.alreadyOnPicked' : 'editor.alreadyOnEverySlide')); return; }
      editor.record();
      scenes.forEach(scene => { apply(scene); editor.changed(scene); });
      editor.renderAll();
      showToast(ui('editor.usedOnEverySlide', { count: scenes.length }));
    },

    /* ---- Overview: every slide large in one window (the editor's dialog) ---- */
    /** options.redraw: after a move, undo or redo (keeps the scroll and the keyboard place); otherwise opens it at the open slide. */
    openOverview(options) {
      const redraw = !!(options && options.redraw);
      const card = editor.element.querySelector('.editor-dialog-card');
      const scrolled = card.scrollTop;
      const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest('.editor-template-grid button[data-name]');
      const focusName = focused ? focused.dataset.name : options && options.focus;
      const dialog = editor.openDialog(ui('editor.overviewTitle'), { overview: true, done: true, icon: 'deck' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const assets = editor.modelAssets(), byName = new Map();
      editor.modelScenes().forEach((scene, index) => {
        byName.set(scene.getAttribute('data-name'), scene);
        const item = document.createElement('button');
        item.dataset.action = 'overview-open';
        item.dataset.name = scene.getAttribute('data-name');   // by name: a stale picture can never open or move another slide
        item.draggable = true;
        item.classList.toggle('is-selected', scene === editor.selected);
        item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
        item.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span></span>';
        item.querySelector('span').textContent = (index + 1) + '. ' + (scene.getAttribute('data-title') || scene.getAttribute('data-name')) + (scene.hasAttribute('data-backup') ? ' · ' + ui('editor.badgeBackup') : '');
        grid.appendChild(item);
      });
      this.watchOverviewPictures(grid, card, byName, assets);   // (each picture made as it comes near: 300 slides open at once)
      const keep = focusName && grid.querySelector('button[data-name="' + CSS.escape(focusName) + '"]');
      if (redraw) {
        card.scrollTop = scrolled;
        if (keep) keep.focus({ preventScroll: true });
      } else {
        const current = grid.querySelector('.is-selected');
        if (current) { this.drawOverviewPicture(current); current.scrollIntoView({ block: 'nearest' }); current.focus(); this.flyOverviewPicture(current, true); }
      }
    },
    overviewWatch: null,   // { observer, resize, draw }: the overview's pictures, made as they come into view
    /** The overview's pictures: all boxes are as wide (one is measured), each picture is made when its tile comes near the view, a few in each frame. */
    watchOverviewPictures(grid, card, byName, assets) {
      const old = this.overviewWatch;
      if (old) { if (old.observer) old.observer.disconnect(); if (old.resize) old.resize.disconnect(); old.queue.clear(); }
      const first = grid.querySelector('.editor-thumb'), watch = { scale: first && first.clientWidth ? first.clientWidth / CONFIG.stage.width : 0 };
      /** Makes one tile's picture (once), scaled, its cover title fitted. */
      watch.draw = item => {
        const stage = item.querySelector('.editor-thumb-stage'), scene = byName.get(item.dataset.name);
        if (!stage || stage.firstChild || !scene || !item.isConnected) return;
        if (watch.scale) stage.style.setProperty('--thumb-scale', watch.scale);
        stage.appendChild(editorCanvas.stillCopyOf(scene, assets));
        fitHeroTitles(stage);
      };
      watch.queue = frameQueue(watch.draw);
      watch.observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { watch.observer.unobserve(entry.target); watch.queue.add(entry.target); }
      }), { root: card, rootMargin: '400px 0px' }) : null;
      grid.querySelectorAll('button[data-name]').forEach(item => { if (watch.observer) watch.observer.observe(item); else watch.queue.add(item); });
      watch.resize = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {   // (the window changed size: one box measured again, the pictures made so far scaled)
        if (!grid.classList.contains('is-overview')) { watch.resize.disconnect(); return; }   // (the window now shows something else: + New slide scales its own)
        const box = grid.querySelector('.editor-thumb');
        if (!box || !box.clientWidth || box.clientWidth / CONFIG.stage.width === watch.scale) return;
        watch.scale = box.clientWidth / CONFIG.stage.width;
        grid.querySelectorAll('.editor-thumb-stage').forEach(stage => { if (stage.firstChild) stage.style.setProperty('--thumb-scale', watch.scale); });
      }) : null;
      if (watch.resize) watch.resize.observe(grid);
      this.overviewWatch = watch;
    },
    /** The overview tile's picture now (the open slide: it flies to it). */
    drawOverviewPicture(item) { if (this.overviewWatch) this.overviewWatch.draw(item); },
    /** A simple FLIP: a copy of a slide's picture flies between the slide on the canvas and its tile in the overview
        (`opening`: out to the grid, the tile waits for it; else from the tile back to the canvas). Nothing with reduced motion. */
    flyOverviewPicture(tile, opening) {
      const stage = editor.element.querySelector('.editor-canvas .editor-stage'), box = tile.querySelector('.editor-thumb');
      const from = stage && stage.getBoundingClientRect(), to = box && box.getBoundingClientRect();
      if (motion.reduced || !from || !to || !from.width || !to.width) return;
      const flyer = box.cloneNode(true);
      flyer.classList.add('editor-flyer');
      Object.assign(flyer.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px' });
      editor.element.appendChild(flyer);
      const frames = [{ transform: 'translate(' + (from.left - to.left) + 'px, ' + (from.top - to.top) + 'px) scale(' + from.width / to.width + ')' }, { transform: 'none' }];
      if (opening) box.style.visibility = 'hidden';
      flyer.animate(opening ? frames : frames.reverse(), { duration: 320, easing: 'cubic-bezier(.2, .75, .2, 1)' }).onfinish = () => { flyer.remove(); box.style.visibility = ''; };
    },
    /** The slide of the model with this data-name, or null. */
    sceneNamed(name) { return editor.modelScenes().find(scene => scene.getAttribute('data-name') === name) || null; },
    /** Where a drop goes, from the pointer: before the picture under it or the next one on its row (also in the gaps);
        null = after the last picture (to the end). */
    dropTargetAt(grid, x, y) {
      for (const item of grid.querySelectorAll('button[data-name]')) {
        const box = item.getBoundingClientRect();
        if (y < box.top) return item;                       // in the gap above this row
        if (y <= box.bottom + 12 && x < box.right) return item;   // on this row (or the gap under it), left of its right edge
      }
      return null;
    },
    /** Drag a slide in the overview to another place (as in the slide list). */
    setUpOverview() {
      const grid = editor.element.querySelector('.editor-template-grid');
      let dragged = null;
      grid.addEventListener('keydown', event => {   // arrows, Home and End move between the slides (as in + New slide)
        const tile = grid.classList.contains('is-overview') && event.target.closest && event.target.closest('button[data-name]');
        if (tile && event.altKey && !event.ctrlKey && !event.metaKey && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {   // Alt+←/→ moves the slide, the focus follows it
          event.preventDefault();
          const scene = this.sceneNamed(tile.dataset.name), all = editor.modelScenes(), at = all.indexOf(scene), to = at + (event.key === 'ArrowLeft' ? -1 : 1);
          if (to < 0 || to >= all.length) return;
          runSafely('editor: overview move', () => {
            editor.moveSlide(scene, event.key === 'ArrowLeft' ? all[to] : all[to + 1] || null);
            const moved = grid.querySelector('button[data-name="' + CSS.escape(tile.dataset.name) + '"]');
            if (moved) moved.focus();
          });
          return;
        }
        if (!tile || event.ctrlKey || event.metaKey || event.altKey || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
        const tiles = Array.from(grid.querySelectorAll('button[data-name]')), next = gridNeighbour(tiles, tiles.indexOf(tile), event.key);
        event.preventDefault();
        if (next) { next.focus(); next.scrollIntoView({ block: 'nearest' }); }
      });
      const clearMarks = () => grid.querySelectorAll('.is-drop-before, .is-drop-after').forEach(item => item.classList.remove('is-drop-before', 'is-drop-after'));
      grid.addEventListener('dragstart', event => {
        const item = grid.classList.contains('is-overview') && event.target.closest && event.target.closest('button[data-name]');
        if (!item) return;
        dragged = this.sceneNamed(item.dataset.name);
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', item.dataset.name);
      });
      grid.addEventListener('dragover', event => {
        if (!dragged) return;
        event.preventDefault();
        clearMarks();
        const target = this.dropTargetAt(grid, event.clientX, event.clientY);
        const items = grid.querySelectorAll('button[data-name]');
        if (target) target.classList.add('is-drop-before'); else if (items.length) items[items.length - 1].classList.add('is-drop-after');
      });
      grid.addEventListener('drop', event => {
        clearMarks();
        if (!dragged) return;
        event.preventDefault();
        const targetItem = this.dropTargetAt(grid, event.clientX, event.clientY);
        const all = editor.modelScenes();
        const target = targetItem ? this.sceneNamed(targetItem.dataset.name) : null;
        const staysPut = target === dragged || all[all.indexOf(dragged) + 1] === target || (!target && all[all.length - 1] === dragged);
        const moving = dragged;
        dragged = null;
        if (staysPut) return;
        // moveSlide redraws everything, the overview too (renderAll); the moved slide keeps the keyboard
        runSafely('editor: overview move', () => {
          editor.moveSlide(moving, target);
          const moved = grid.querySelector('button[data-name="' + CSS.escape(moving.getAttribute('data-name')) + '"]');
          if (moved) moved.focus({ preventScroll: true });
        });
      });
      grid.addEventListener('dragend', () => { dragged = null; clearMarks(); });
    },

    /* ---- Preview the slide's transition (Slide tab): a playing copy of the slide before it and of this slide ---- */
    previewTransition(kind) {   // (kind: another one than the slide's own, for the pointer on a tile of the pane)
      const scene = editor.selected;
      if (!scene || !editorCanvas.stageElement) return;
      if (editorTools.playStep >= 0) editorTools.stopPlaying();
      this.stopPreview();
      const scenes = editor.modelScenes();
      const before = scenes[scenes.indexOf(scene) - 1] || null;
      const assets = editor.modelAssets();
      const playingCopy = source => {   // like the canvas copy, but it may move (no still-slide around it)
        const copy = document.importNode(source, true);
        copy.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
        resolveAssets(copy, assets);
        copy.querySelectorAll('.qr-code').forEach(element => runSafely('QR code', () => drawQrCode(element)));
        copy.querySelectorAll('.chart').forEach(figure => runSafely('chart', () => drawChart(figure)));
        copy.querySelectorAll('video').forEach(video => { video.removeAttribute('autoplay'); video.muted = true; });
        copy.inert = true;
        return copy;
      };
      editorTools.applyModelAnimations();   // the animations made in the editor play too (as in Play slide)
      const stage = document.createElement('div');
      stage.className = 'stage editor-transition-preview';
      stage.setAttribute('style', editor.model.getElementById('deck').getAttribute('style') || '');   // the pace set in the Presentation tab
      stage.style.transform = editorCanvas.stageElement.style.transform;   // the canvas's scale
      stage.dataset.direction = 'forward';
      stage.dataset.transition = kind === undefined ? scene.getAttribute('data-transition') || '' : kind;
      stage.dataset.transitionSpeed = scene.getAttribute('data-transition-speed') || '';
      stage.setAttribute('aria-hidden', 'true');
      stage.dataset.slide = scene.getAttribute('data-name');   // the logo's size and place follow the slide (as in the presentation)
      markHideLogo(stage, scene);
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (logo) { const logoCopy = document.importNode(logo, true); resolveAssets(logoCopy, assets); stage.appendChild(logoCopy); }
      const incoming = playingCopy(scene);
      const outgoing = before ? playingCopy(before) : null;
      if (outgoing) {   // the slide before shows as it ends: everything there (its clicks done, its rise-ins finished)
        outgoing.classList.add('is-active', 'is-visible');
        applyCueState(outgoing, undefined, { live: false, effects: false });   // (all its clicks shown)
        if (outgoing.hasAttribute('data-end-state')) outgoing.classList.add('is-finished');
        stage.appendChild(outgoing);
      }
      stage.appendChild(incoming);
      editorCanvas.stageElement.parentElement.appendChild(stage);
      if (outgoing && ['cover', 'wipe'].includes(stage.dataset.transition)) outgoing.style.clipPath = 'inset(0 0 0 0)';   // Cover, Wipe: its clip starts whole (as leaveScene does)
      if (outgoing && ['circle', 'split'].includes(stage.dataset.transition)) outgoing.style.setProperty('--scene-hole', '0%');   // Circle: its hole starts closed
      if (outgoing && stage.dataset.transition === 'cube') Object.assign(outgoing.style, { transition: 'none', transform: CUBE_FACING });   // Cube: from where it faces you (as leaveScene does)
      void stage.offsetWidth;   // the start positions first, then the change (as goToSlide does)
      const morphing = stage.dataset.transition === 'morph';   // parts the slides share glide (named ones with every transition), as goToSlide does
      const morphPlaces = runSafely('morph', () => slideMorph.capture(slideMorph.plan(outgoing, incoming, morphing), morphing), null);
      if (outgoing) outgoing.getAnimations({ subtree: true }).forEach(animation => { try { animation.finish(); } catch (e) { /* an endless one */ } });
      if (outgoing) { outgoing.classList.remove('is-active'); outgoing.classList.add('is-leaving'); outgoing.style.removeProperty('clip-path'); outgoing.style.removeProperty('--scene-hole'); if (stage.dataset.transition === 'cube') { outgoing.style.removeProperty('transform'); outgoing.style.removeProperty('transition'); } }
      incoming.classList.add('is-active', 'is-visible');
      runSafely('morph', () => slideMorph.play(incoming, morphPlaces, stage));
      stage.addEventListener('pointerdown', () => this.stopPreview());   // a click ends it
      this.transitionPreview = { stage, timer: setTimeout(() => this.stopPreview(), CONFIG.editor.transitionPreviewMs) };
    },
    /** Ends a running preview at once (a new preview, Play slide, a redraw). */
    stopPreview() {
      if (this.transitionPreview) {
        clearTimeout(this.transitionPreview.timer);
        this.transitionPreview.stage.remove();
        this.transitionPreview = null;
        if (editorTools.playStep < 0) { const style = byId('editorAnimationStyles'); if (style) style.remove(); }   // Play slide keeps its own
      }
      const preview = this.previewing;
      if (!preview) return;
      this.previewing = null;
      preview.element.classList.remove('is-previewing');
      preview.animations.forEach(animation => animation.cancel());
    },

    /* ======== LOGO ======== */

    /** The Logo group of the Presentation tab. */
    logoPanelHtml() {
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (!logo) return '';
      const corner = logo.getAttribute('data-corner') || '';
      const corners = LOGO_CORNERS.map(([value, label]) => '<option value="' + value + '"' + (value === corner ? ' selected' : '') + '>' + escapeHtml(ui(label)) + '</option>').join('');
      const check = (field, on, label) => '<label class="editor-check"><input type="checkbox" data-logo-field="' + field + '"' + (on ? ' checked' : '') + '><span>' + escapeHtml(ui(label)) + '</span></label>';
      return '<h4 class="editor-logo-heading" data-ui="editor.sectionLogo"></h4>' +
        '<div class="editor-buttons"><button data-action="replace-logo" data-ui="editor.replaceLogo"></button></div>' +
        check('show', !logo.hasAttribute('hidden'), 'editor.logoShow') +
        '<div class="editor-row">' + editor.field('editor.logoCorner', '<select data-logo-field="corner">' + corners + '</select>') +
        editor.field('editor.logoSize', '<input type="number" min="10" max="100" step="1" data-step-by="5" data-logo-field="size" value="' + this.logoSize(logo) + '">') + '</div>' +
        check('large', logo.getAttribute('data-large') !== 'off', 'editor.logoLarge');
    },
    /** Size in the corner, in % of the logo's full size (the CSS default is 37%). */
    logoSize(logo) {
      const match = (logo.getAttribute('style') || '').match(/--logo-scale:\s*([\d.]+)/);
      return match ? Math.round(parseFloat(match[1]) * 100) : 37;
    },
    /** A Logo field changed: one undo step. */
    setLogo(input) {
      const logo = editor.modelStage().querySelector(':scope > .logo');
      if (!logo) return;
      const field = input.dataset.logoField;
      editor.edit(() => {
        if (field === 'show') logo.toggleAttribute('hidden', !input.checked);
        else if (field === 'large') { if (input.checked) logo.removeAttribute('data-large'); else logo.setAttribute('data-large', 'off'); }
        else if (field === 'corner') { if (input.value) logo.setAttribute('data-corner', input.value); else logo.removeAttribute('data-corner'); }
        else if (field === 'size') {
          const typed = parseFloat(input.value);
          const percent = Number.isFinite(typed) ? clamp(Math.round(typed), 10, 100) : 37;   // empty or not a number: normal size
          logo.style.removeProperty('--logo-scale');
          if (percent !== 37) logo.style.setProperty('--logo-scale', String(percent / 100));
          if (!logo.getAttribute('style')) logo.removeAttribute('style');
        }
      }, { node: logo });
    },
    /** A click on the logo on the canvas: the Presentation tab, scrolled to the Logo group. */
    openLogoSettings() {
      editorCanvas.selectElement(null);
      editor.panelTab = 'deck';
      editor.renderPanel();
      editorCommands.openDock('right');   // a hidden panel: show it (section 20c)
      const heading = editor.element.querySelector('.editor-logo-heading');
      const body = editor.element.querySelector('.editor-panel-body');
      if (heading && body) body.scrollTop += heading.getBoundingClientRect().top - body.getBoundingClientRect().top;   // only the panel scrolls
    },

    /** A row's name in the Layers tab: its own name; a block that holds several others by what it is and how many
        ("Cards · 3 items", not all their words run together); else its text or kind (labelOf). Its text is the row's tooltip. */
    layerName(element) {
      const own = this.cleanName(element.getAttribute('data-editor-name'));
      if (own) return '“' + own + '”';
      const blocks = Array.from(element.children).filter(child => !INLINE_TAGS.has(child.tagName) && !child.matches('.speaker-notes, style, script, svg'));
      if (blocks.length >= 2) return editorCanvas.partNameOf(element) + ' · ' + ui('editor.layerItems', { count: blocks.length });
      return editorTools.labelOf(element);
    },

    /* ======== UNDO HISTORY ======== */

    /* ---- History (▾ next to Undo): the last changes by name, a timeline with an icon for the kind of change ---- */
    /** The icon of an undo step, from what it changed: slides added or removed, reordered, a theme, a comment, text, or looks. */
    historyIcon(step, after) {
      const strip = html => html.replace(/<[^>]*>/g, '');
      const before = step.children, now = after.children;
      if (step.themeChange) return 'palette';
      if (before.length !== now.length) return now.length > before.length ? 'plus' : 'trash';
      const pairs = before.map((html, at) => [html, now[at]]).filter(([was, is]) => was !== is);
      if (!pairs.length) return 'settings';   // (the deck's own settings, a talk version, a block)
      if (before.slice().sort().join() === now.slice().sort().join()) return 'grip';   // (the same slides in another order)
      const quiet = html => html.replace(/ data-(?:editor-note(?:-done)?|review-ids)="[^"]*"/g, '');
      if (pairs.every(([was, is]) => quiet(was) === quiet(is))) return 'comment';
      return pairs.some(([was, is]) => strip(was) !== strip(is)) ? 'type' : 'sliders';
    },
    /** The History list under `button`: the last 20 changes, a press undoes back to one. */
    openHistory(button) {
      const steps = editor.history.slice(-20), live = editor.snapshot();
      const time = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const rows = steps.map((step, i) => '<button role="menuitem" data-action="history-go" data-steps="' + (steps.length - i) + '"><span class="history-icon">' + uiIcon(this.historyIcon(step, steps[i + 1] || live)) + '</span>' +
        '<span class="history-text"><b>' + escapeHtml(step.label || ui('editor.historyChange')) + '</b><small>' + escapeHtml([step.where, step.time ? time(step.time) : ''].filter(Boolean).join(' · ')) + '</small></span></button>').reverse();
      this.openList(button, 'editor-history', steps.length ? '<p class="history-now"><span aria-hidden="true"></span>' + escapeHtml(ui('editor.historyNow')) + '</p>' + rows.join('') + '<p class="editor-note history-hint">' + escapeHtml(ui('editor.historyHint')) + '</p>' :
        emptyState('history', 'editor.historyEmpty', 'editor.historyEmptyNext'));
    },
    /** A pop-up list under a bar button (History, + Insert): one at a time; a second click on its button closes it. */
    openList(button, className, innerHtml) {
      if (this.closeHistory()) return;
      const list = this.historyList = document.createElement('div');
      this.historyButton = button;   // keyboard: Esc gives it the focus back
      list.className = 'editor-menu ' + className;
      list.innerHTML = innerHtml;
      list.setAttribute('role', list.querySelector('[role="menuitem"]') ? 'menu' : 'group');   // (a menu has menu items; a gallery or a list of choices is a labelled group)
      list.setAttribute('aria-label', button.getAttribute('aria-label') || button.textContent.trim() || button.title);   // (named by its button)
      button.setAttribute('aria-expanded', 'true');
      editor.element.appendChild(list);
      const box = button.getBoundingClientRect();
      list.style.left = box.left + 'px';
      list.style.top = box.bottom + 6 + 'px';
      const room = window.innerWidth - 8 - (box.left + list.offsetWidth);   // (a wide list stays on the screen; offsetWidth: its size without the opening animation's scale)
      if (room < 0) list.style.left = Math.max(8, box.left + room) + 'px';
      // (no room below the button but more above, e.g. the selection bar near the bottom: it opens upward)
      const below = window.innerHeight - box.bottom - 14, above = box.top - 14;
      if (list.offsetHeight > below && above > below) {
        list.style.top = Math.max(8, box.top - 6 - Math.min(list.offsetHeight, above)) + 'px';
        fitMenuOnScreen(list);
      } else fitMenuOnScreen(list, true);   // (a long list scrolls, under its button)
      const first = list.querySelector('.gallery-tile.is-current:not(:disabled), [aria-current]:not(:disabled)') || list.querySelector('button');   // (a gallery: on the current choice)
      if (first) first.focus();
      else { list.tabIndex = -1; list.focus(); }   // (an empty list: the keyboard is in it, so Esc closes it)
      this.historyOutside = event => { if (!list.contains(event.target) && !button.contains(event.target)) this.closeHistory(); };   // ▾ itself toggles it
      document.addEventListener('pointerdown', this.historyOutside, true);
    },
    /** Keys while the list is open: arrows, Home and End move through it, Enter and Space press the item, any other key
        closes it; nothing reaches the slide. True when the list was open. */
    onHistoryKey(event) {
      if (!this.historyList) return false;
      if (event.key !== 'Escape' && event.target && event.target.closest && event.target.closest('.insert-search')) return false;   // (typing in the + Insert search: the list stays open)
      const items = Array.from(this.historyList.querySelectorAll('button')).filter(item => item.getClientRects().length);   // (not the ones of a hidden tab)
      const index = items.indexOf(document.activeElement);
      if (['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) {   // (← → too: a gallery is a grid)
        event.preventDefault();
        const target = index < 0 ? items[0] : gridNeighbour(items, index, event.key);   // (works in a gallery grid and in a plain list)
        if (target) target.focus();
      } else if (this.typeIntoInsertSearch(event)) {
        /* a letter typed on a tile of + Add: it goes into the search field */
      } else if (event.key !== 'Enter' && event.key !== ' ') {
        event.preventDefault();
        const button = this.historyButton;
        this.closeHistory();
        if (button && button.isConnected) button.focus();
      }
      return true;
    },
    /** A character typed while a tile of + Add has the keyboard (a tablet or phone puts it on the first tile): it goes into the search field, which takes the keyboard. True when it did. */
    typeIntoInsertSearch(event) {
      const list = this.historyList, search = list.matches && list.matches('.editor-insert-menu') ? list.querySelector('.insert-search') : null;
      if (!search || event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return false;
      event.preventDefault();
      search.focus({ preventScroll: true });
      search.value += event.key;
      search.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    },
    /** True when the list was open. */
    closeHistory() {
      if (!this.historyList) return false;
      if (editor.byKeyboard && this.historyList.contains(document.activeElement) && !this.historyList.matches('.editor-insert-menu')) this.historyButton.focus({ preventScroll: true });   // (a choice made with the keyboard: it stays at the button)
      fadeOut(this.historyList);
      this.historyList = null;
      this.historyButton.setAttribute('aria-expanded', 'false');
      editorGallery.stopHover();   // (a preview under the pointer stops with the list)
      document.removeEventListener('pointerdown', this.historyOutside, true);
      return true;
    },
  };
