//@ Section 20: editorLayers methods for grid, snap, pan, distances, copies left by a drag, every slide, overview and transition preview; continues in 20-extras-logo-history.
//@ inside: const editorLayers = { ... } (from 20-extras-style-appearance)
//@ uses: editor, stage, editorCanvas, escapeHtml, editorTools, scenes, CONFIG, SHAPES, applyCueState, slideMorph, slideGaps, editorTalkView (from 17-editor-core-editor, 02-state, 18-editor-canvas, 03-helpers, 19-tools-animations-2, 01-config, 19-tools-animations, 06-behaviours, 07-components-agenda-morph, 17-editor-routes-view)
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
      for (let parent = element.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) { showToast(ui('editor.alignTurnedGroup')); return; }   // (its places count in that turned frame)
      const box = editorCanvas.boxInStage(element);
      const origin = this.lineUpOnSlide(element) ? { left: 0, top: 0, width: CONFIG.stage.width, height: CONFIG.stage.height } : editorCanvas.freeOrigin(element);
      const dx = { left: origin.left - box.left, centre: origin.left + origin.width / 2 - (box.left + box.width / 2), right: origin.left + origin.width - (box.left + box.width) }[edge] || 0;
      const dy = { top: origin.top - box.top, middle: origin.top + origin.height / 2 - (box.top + box.height / 2), bottom: origin.top + origin.height - (box.top + box.height) }[edge] || 0;
      if (Math.abs(dx) >= .5 || Math.abs(dy) >= .5) editorCanvas.change(() => editorTools.shift(element, dx, dy));   // (there already: no empty undo step)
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
        const copy = editorCanvas.freshCopyWithRules(item);
        const space = item.previousSibling && item.previousSibling.nodeType === Node.TEXT_NODE && !item.previousSibling.textContent.trim() ? item.previousSibling.cloneNode() : document.createTextNode('\n');
        item.before(copy, space);   // on a line of its own in the file
        const names = [copy, ...copy.querySelectorAll('[data-css]')].map(node => node.getAttribute('data-css'));
        return [copy, space, ...Array.from(editorCanvas.scene.children).filter(node => node.matches('style[data-element-css]') && names.includes(node.getAttribute('data-element-css')))];   // (its rules go with it when nothing moved)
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
      const assets = editor.modelAssets(), byName = new Map(), chapters = editor.chapterRuns(), marks = editorTalkView.marks(editor.modelScenes());   // (round 304: talk-version dots, the place in the version you work in)
      editor.modelScenes().forEach((scene, index) => {
        byName.set(scene.getAttribute('data-name'), scene);
        const item = document.createElement('button');
        item.dataset.action = 'overview-open';
        item.dataset.name = scene.getAttribute('data-name');   // by name: a stale picture can never open or move another slide
        item.draggable = true;
        item.classList.toggle('is-selected', scene === editor.selected);
        item.classList.toggle('is-skipped', scene.hasAttribute('data-skip'));
        item.classList.toggle('is-off-version', !!marks[index] && marks[index].off);
        const chapter = chapters[index] && chapters[index].text ? editorLanguages.titleOf(scene) || scene.getAttribute('data-title') : '';   // (round 254: the chapter's name once, at its first slide; each caption its own slide's heading)
        item.innerHTML = (chapter ? '<b class="overview-chapter"></b>' : '') + '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><span class="overview-caption"></span>' + editorTalkView.markHtml(marks[index], 'overview-route-marks');
        if (chapter) item.querySelector('.overview-chapter').textContent = chapter;
        item.querySelector('.overview-caption').textContent = (index + 1) + '. ' + editorLanguages.headingOf(scene) + (scene.hasAttribute('data-backup') ? ' · ' + ui('editor.badgeBackup') : '') + (scene.hasAttribute('data-skip') ? ' · ' + ui('editor.badgeSkipped') : '');
        if (marks[index]) item.setAttribute('aria-description', editorTalkView.words(marks[index]));
        grid.appendChild(item);
      });
      this.watchOverviewPictures(grid, card, byName, assets);   // (each picture made as it comes near: 300 slides open at once)
      slideGaps.attach(grid, card, 'x', ':scope.is-overview > button[data-name]');   // (round 253: + between slides; the window's grid is shared, only the Overview's tiles have gaps)
      if (!grid.gapKeys) { grid.gapKeys = true; grid.addEventListener('keydown', event => { const tile = grid.classList.contains('is-overview') && event.target.closest && event.target.closest('button[data-name]'); if (tile) slideGaps.onKey(event, Array.from(grid.querySelectorAll(':scope > button[data-name]')).indexOf(tile)); }); }
      requestAnimationFrame(() => runSafely('slide gaps', () => slideGaps.refresh()));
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

