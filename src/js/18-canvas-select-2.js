//@ Section 18: editorCanvas methods for layout items (free placement of several, pictures and blocks in a layout), second half of 18-canvas-select.
//@ inside: const editorCanvas = { ... } (from 18-canvas-select)
//@ uses: editor, editorTools, editorLayers, CONFIG, editorMotion, stage, showToast, editorCommands, clamp (from 17-editor-core, 19-tools-animations-2, 20-editor-extras, 01-config, 20b-editor-motion, 02-state, 03c-interface, 20c-commands-menus, 03-helpers)
//@ where: editor-only
    /** Places several layout items freely at once, each exactly where it is now: all measured first (one leaving the
        layout moves the others up), then placed, then put right once more. */
    freeTogether(items) {
      const measure = item => { const rotation = item.style.rotate; item.style.rotate = ''; const box = this.boxInStage(item); const contentWidth = parseFloat(getComputedStyle(item).width) || box.width; item.style.rotate = rotation; return { item, box, contentWidth }; };
      const measured = items.map(measure);
      measured.forEach(entry => this.setFree(entry.item, true, entry));
      measured.forEach(({ item, box }) => {
        const now = measure(item).box;
        if (Math.abs(now.left - box.left) >= .5) item.style.setProperty('--x', Math.round(this.freeValue(item, '--x') + box.left - now.left) + 'px');
        if (Math.abs(now.top - box.top) >= .5) item.style.setProperty('--y', Math.round(this.freeValue(item, '--y') + box.top - now.top) + 'px');
      });
    },
    /** A picture or video in the layout: its four corners show, and a corner drag places it freely first (startDrag), so a
        basic user can size it as in any slide program without knowing Place freely. */
    canFreeResize(element) {
      return !!element && !this.isFree(element) && !editorLayers.isLocked(element) && !element.closest('[data-group]') &&
        element.parentElement !== this.scene && (element.matches('.image-frame, .video-frame') || (element.matches('img, video') && !element.parentElement.matches('.image-frame, .video-frame')));
    },
    /** A block that lies in a layout (not the slide's own column, not the slide itself): it can move to another place there. */
    canReorder(element) {
      return !!element && !!element.parentElement && element.parentElement !== this.scene && this.scene.contains(element.parentElement) && !element.matches('.speaker-notes, td, th');
    },
    /** Drags a block in the layout: a line shows where it goes among the blocks next to it; pulled out of the box that holds
        it (or with Alt) a dashed box shows where it lands, placed freely. Esc cancels; a click (no move) does nothing. */
    startReorder(downEvent) {
      downEvent.preventDefault();
      const element = this.selected;
      if (!element || this.isFree(element) || !this.canReorder(element) || editorLayers.refuses([element])) return false;
      this.finishTyping();
      const parent = element.parentElement;
      const overlay = this.stageElement.querySelector('.editor-overlay');
      const line = overlay.querySelector('.editor-insert-line'), dropBox = overlay.querySelector('.editor-drop-box');
      const startBox = this.boxInStage(element), parentBox = this.boxInStage(parent);
      const others = Array.from(parent.children).filter(node => node !== element && !this.isFree(node) && !node.matches('.speaker-notes, [data-editor-hidden], [aria-hidden="true"]') && node.getClientRects().length)   // (a layout's drawn decoration is no place to drop)
        .map(node => ({ node, box: this.boxInStage(node) }));
      const sameRow = (a, b) => Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2;
      const thickness = 4 / this.scale, reach = downEvent.pointerType === 'touch' ? Math.max(CONFIG.editor.detachPx, 64 / this.scale) : CONFIG.editor.detachPx;   /* (a finger wobbles: a wider margin before the block leaves the layout) */
      let moved = false, drop = null;   // drop: { node, before } or { free: true }
      element.classList.add('is-editor-dragged');
      const show = (node, style) => { node.hidden = false; Object.assign(node.style, style); };
      const onMove = moveEvent => {
        if (!moved && Math.abs(moveEvent.clientX - downEvent.clientX) + Math.abs(moveEvent.clientY - downEvent.clientY) < 5) return;
        if (!moved) { moved = true; editor.element.classList.add('is-moving'); }
        const point = this.stagePoint(moveEvent);
        const dx = (moveEvent.clientX - downEvent.clientX) / this.scale, dy = (moveEvent.clientY - downEvent.clientY) / this.scale;
        const outside = point.x < parentBox.left - reach || point.x > parentBox.left + parentBox.width + reach || point.y < parentBox.top - reach || point.y > parentBox.top + parentBox.height + reach;
        if (outside || moveEvent.altKey || !others.length) {
          drop = { free: true };
          line.hidden = true;
          show(dropBox, { left: startBox.left + dx + 'px', top: startBox.top + dy + 'px', width: startBox.width + 'px', height: startBox.height + 'px' });
          dropBox.dataset.label = ui('editor.dropPlaceFreely');
          return;
        }
        dropBox.hidden = true;
        // the nearest block; before or after it (across for blocks side by side, else up and down)
        const distance = box => Math.hypot(Math.max(box.left - point.x, 0, point.x - box.left - box.width), Math.max(box.top - point.y, 0, point.y - box.top - box.height));
        const nearest = others.reduce((best, other) => (distance(other.box) < distance(best.box) ? other : best));
        const across = others.some(other => other !== nearest && sameRow(other.box, nearest.box)) || sameRow(startBox, nearest.box);
        const box = nearest.box;
        const before = across ? point.x < box.left + box.width / 2 : point.y < box.top + box.height / 2;
        drop = { node: nearest.node, before };
        if (across) show(line, { left: (before ? box.left - thickness * 2 : box.left + box.width + thickness) + 'px', top: box.top + 'px', width: thickness + 'px', height: box.height + 'px' });
        else show(line, { left: box.left + 'px', top: (before ? box.top - thickness * 2 : box.top + box.height + thickness) + 'px', width: box.width + 'px', height: thickness + 'px' });
      };
      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', onKey, true);
        element.classList.remove('is-editor-dragged');
        if (editor.element) editor.element.classList.remove('is-moving');
        requestAnimationFrame(() => editorCommands.placeBar());
        line.hidden = true;
        dropBox.hidden = true;
      };
      const cancel = () => { drop = null; finish(); };
      const onKey = keyEvent => { if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); keyEvent.stopPropagation(); cancel(); } };
      const onUp = upEvent => {
        const target = drop;
        finish();
        if (!moved || !target) return;
        if (target.free) {
          const dx = (upEvent.clientX - downEvent.clientX) / this.scale, dy = (upEvent.clientY - downEvent.clientY) / this.scale;
          editor.nextLabel = ui('editor.historyPlaceFreely');
          const unit = element.matches('.image-frame > img, .video-frame > video') ? element.parentElement : element;   // (a framed picture: its frame goes, or the frame would cut it away)
          this.change(() => {
            this.setFree(unit, true);   // where it was, then moved by the drag
            unit.style.setProperty('--x', Math.round(this.freeValue(unit, '--x') + dx) + 'px');
            unit.style.setProperty('--y', Math.round(this.freeValue(unit, '--y') + dy) + 'px');
          }, { rerender: true });
          editor.nextLabel = null;
          showToast(ui('editor.placedFreelyToast'));
          return;
        }
        if ((target.before ? target.node.previousElementSibling : target.node.nextElementSibling) === element) return;   // where it already was
        editor.nextLabel = ui('editor.historyReorder');
        this.change(() => {
          // the first move in this row or column: each part notes its place in the layout, so Reset the layout can put the order back
          const parent = element.parentElement;
          if (!Array.from(parent.children).some(child => child.hasAttribute('data-editor-home'))) Array.from(parent.children).forEach((child, index) => child.setAttribute('data-editor-home', index));
          if (target.before) target.node.before(element); else target.node.after(element);
        });
        editor.nextLabel = null;
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', onKey, true);
      return true;
    },
    /** Drags a freely placed element: 'move', 'rotate', or 'resize' by a handle (dir: n, ne, e, se, s, sw, w, nw). */
    startDrag(event, mode, dir) {
      event.preventDefault();
      const together = mode === 'move' && this.movesAsGroup() && !editorMotion.records(mode) ? this.groupLayoutMembers() : [];   // several selected: the layout ones are placed freely first
      const freeFirst = mode === 'resize' && dir && dir.length === 2 && this.canFreeResize(this.selected);   // a picture in the layout, by a corner
      if ((!this.isFree(this.selected) && !together.includes(this.selected) && !freeFirst) || editorLayers.refuses([this.selected])) return false;
      if (editorMotion.records(mode) && editorTools.group.length > 1) { showToast(ui('editor.recordOneElement')); return false; }   // Record: one element at a time
      editor.element.classList.add('is-dragging-handle');   // the selection bar hides meanwhile (section 20c)
      const connected = this.selected.getAttribute('data-connect');   // a connected arrow moved by hand: an ordinary arrow from now on (not on a click without a move)
      if (connected) this.selected.removeAttribute('data-connect');
      this.finishTyping();
      editor.nextLabel = ui({ move: 'editor.historyMove', resize: 'editor.historyResize', rotate: 'editor.historyTurn' }[mode]);
      editor.record();
      editor.nextLabel = null;
      if (together.length) this.freeTogether(together);   // (in this undo step)
      if (freeFirst) { this.freeTogether([this.selected]); this.drawSelection(); }   // (in this undo step too; the message comes with the first move)
      const element = this.selected;
      // Ctrl+drag: a copy stays where it was (of the group's free elements too); removed again when nothing moved
      const copies = mode === 'move' && (event.ctrlKey || event.metaKey) && !editorMotion.records(mode) ? editorLayers.leaveCopies([element].concat(editorTools.group.filter(other => other !== element && this.isFree(other) && !editorLayers.isLocked(other)))) : [];
      // everything the drag needs from its start to its end (moved and heightTouched change on the way)
      const drag = { mode, dir, element, together, freeFirst, connected, copies, moved: false };
      drag.start = this.dragStartOf(event, element, mode);
      const turned = (parseFloat(element.style.rotate) || 0) * Math.PI / 180;
      drag.turn = { cos: Math.cos(turned), sin: Math.sin(turned) };   // a resize follows the element's own (turned) sides
      drag.readout = this.stageElement.querySelector('.editor-readout');
      drag.styleBefore = element.getAttribute('style') || '';
      drag.heightTouched = false;   // corner handle: an element without a height of its own gets one only when it is dragged downwards (or Shift)
      // rotate handle: the angle from the element's middle to the pointer, added to the rotation it had
      drag.middle = (() => { const box = element.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })();
      drag.rotation = { start: Math.atan2(event.clientY - drag.middle.y, event.clientX - drag.middle.x), from: parseFloat(element.style.rotate) || 0 };
      drag.rotateLabel = mode === 'rotate' && this.stageElement.querySelector('.editor-rotate');
      Object.assign(drag, this.dragTargetsOf(element, mode));   // others, anchors, sizeTargets
      // a group: its members scale with it (their places and sizes; a text gets a width, its height follows its text)
      drag.members = mode === 'resize' && element.hasAttribute('data-group') ? this.groupMembersOf(element) : null;
      drag.groupStart = drag.members ? { w: this.freeValue(element, '--w') || element.offsetWidth, h: this.freeValue(element, '--h') || element.offsetHeight } : null;
      drag.sceneBox = this.freeOrigin(element);   // coordinates are relative to this box
      drag.followers = mode === 'move' ? editorTools.group.filter(other => other !== element && this.isFree(other) && !editorLayers.isLocked(other)).map(other => ({ other, x: this.freeValue(other, '--x'), y: this.freeValue(other, '--y') })) : [];
      // the others a drag changes (a resized group's members, the selected ones that move along): as they were, so a drag
      // that changes nothing at all leaves no empty undo step (dragEnd)
      drag.alsoChanged = (drag.members || []).map(({ child }) => child).concat(drag.followers.map(({ other }) => other));
      drag.othersBefore = drag.alsoChanged.map(other => other.getAttribute('style') || '');
      const onMove = moveEvent => this.dragMove(drag, moveEvent);
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        this.dragEnd(drag);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);   // touch: the browser may take the gesture over; the drag ends there
      return true;
    },
    /** Where a drag starts: the pointer, the element's place and sizes, whether it keeps its proportions and whether a corner scales its text. */
    dragStartOf(event, element, mode) {
      const start = { x: event.clientX, y: event.clientY, left: this.freeValue(element, '--x'), top: this.freeValue(element, '--y'), width: this.freeValue(element, '--w') || parseFloat(getComputedStyle(element).width) || element.offsetWidth, height: this.freeValue(element, '--h'),
        boxHeight: parseFloat(getComputedStyle(element).height) || element.offsetHeight,   // the CSS sizes (inside padding and border), as --w / --h set them
        outerWidth: element.offsetWidth, outerHeight: element.offsetHeight,   // the whole box (with padding and border): what --x / --y place
        keepsRatio: element.matches('img, video, .image-frame, .video-frame, .icon-badge, .icon-art, [data-keep-ratio]') || !!element.querySelector(':scope > img, :scope > video') };   // a picture keeps its proportions (Shift frees them)
      start.fullHeight = start.height || start.boxHeight || 1;
      // a text box (not a shape, picture or group; not Keep fitting, which sizes its text itself): a corner scales its text
      // with it, like a picture, and its lines stay as they are (Alt: only the box, as before)
      start.scalesText = mode === 'resize' && !!editorTools.textOf(element) && !element.matches('.shape, .icon-badge, .icon-art, .group, [data-group], img, video, .image-frame, .video-frame') && !element.querySelector('img, video, svg') &&
        !(element.hasAttribute('data-fit-text') && editorTools.canFitText(element));   // (Keep fitting sizes its text itself, while it can: with a height of its own)
      if (start.scalesText) {
        start.fontPx = parseFloat(getComputedStyle(element).fontSize) || 16;
        start.parentFontPx = parseFloat(getComputedStyle(element.parentElement).fontSize) || 16;
        start.inline = { font: element.style.fontSize, fontPriority: element.style.getPropertyPriority('font-size'), w: element.style.getPropertyValue('--w'), h: element.style.getPropertyValue('--h') };
        const styleAttribute = element.getAttribute('style');
        // only when all of its text follows its size: a card or stat whose parts have sizes of their own (rem) would not scale
        const parts = Array.from(element.querySelectorAll('*')).filter(part => Array.from(part.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()));
        const sizes = parts.map(part => parseFloat(getComputedStyle(part).fontSize));
        element.style.fontSize = start.fontPx * 2 + 'px';
        start.scalesText = parts.every((part, index) => Math.abs(parseFloat(getComputedStyle(part).fontSize) / sizes[index] - 2) < .05);
        if (styleAttribute === null) element.removeAttribute('style'); else element.setAttribute('style', styleAttribute);   // exactly as it was (also an !important)
      }
      return start;
    },
    /** What a drag snaps to: the boxes of the other free elements, the slide's own blocks as guides, and their sizes to match while resizing. */
    dragTargetsOf(element, mode) {
      const movesAlong = other => other === element || element.contains(other) || (mode === 'move' && editorTools.group.some(member => member === other || member.contains(other)));
      const freeOthers = Array.from(this.scene.querySelectorAll('.is-free')).filter(other => !movesAlong(other) && !other.closest('[data-editor-hidden]'));   // not the ones that move along, not hidden ones
      const others = freeOthers.map(other => this.boxInStage(other));
      // the slide's own blocks (a heading, a card, an image in the layout): their edges and middles are guides too, and
      // their sizes are sizes to match while resizing (not the blocks that hold the element)
      const blocks = mode === 'move' || mode === 'resize' ? editorLayers.layerElements().filter(other => !this.isFree(other) && !movesAlong(other) && !other.contains(element) && !other.closest('[data-editor-hidden], .is-free')).slice(0, CONFIG.editor.guideBlocks) : [];
      const anchors = blocks.map(other => this.boxInStage(other));
      const sizeTargets = freeOthers.concat(blocks).map(other => ({ width: other.offsetWidth, height: other.offsetHeight, label: editorTools.labelOf(other) }));   // whole boxes, as laid out (not turned)
      return { others, anchors, sizeTargets };
    },
    /** The free elements of a group with their places and sizes at the start, a group inside it with its own elements (their places count from it: the same scale). */
    groupMembersOf(box) {
      return Array.from(box.children).filter(child => this.isFree(child)).flatMap(child => [{
        child, x: this.freeValue(child, '--x'), y: this.freeValue(child, '--y'), w: this.freeValue(child, '--w') || child.offsetWidth, h: this.freeValue(child, '--h') }].concat(child.hasAttribute('data-group') ? this.groupMembersOf(child) : []));
    },
    /** A text box back to its own size, width and height (each move starts from these: Alt pressed or let go mid-drag). */
    restoreDragText(drag) {
      const { element, start } = drag;
      element.style.setProperty('font-size', start.inline.font, start.inline.fontPriority);
      if (start.inline.w) element.style.setProperty('--w', start.inline.w); else element.style.removeProperty('--w');
      if (start.inline.h) element.style.setProperty('--h', start.inline.h); else element.style.removeProperty('--h');
    },
    /** Shows the drag's readout (place or size) next to the pointer. */
    showDragReadout(drag, moveEvent, text) {
      const readout = drag.readout;
      if (!readout) return;
      const point = this.stagePoint(moveEvent), gap = 18 / this.scale;
      readout.hidden = false;
      readout.textContent = text;
      Object.assign(readout.style, { left: Math.min(point.x + gap, CONFIG.stage.width - 220 / this.scale) + 'px', top: Math.min(point.y + gap, CONFIG.stage.height - 40 / this.scale) + 'px' });
    },
    /** One pointer move of a drag: resizes, turns or moves the element (and what goes along), then redraws the selection. */
    dragMove(drag, moveEvent) {
      const start = drag.start;
      const dx = (moveEvent.clientX - start.x) / this.scale, dy = (moveEvent.clientY - start.y) / this.scale;
      if (!drag.moved && Math.abs(moveEvent.clientX - start.x) + Math.abs(moveEvent.clientY - start.y) > 3) {
        drag.moved = true;
        if (drag.freeFirst) showToast(ui('editor.placedFreelyToSize'));   // (a picture taken out of the layout to size it: said once it really moves)
      }
      const free = moveEvent.altKey || !editorLayers.snapping;   // Alt, or Snap switched off under the canvas: no snapping
      if (drag.mode === 'resize') {
        if (!drag.moved) return;   // a press without a real move changes nothing (no height from a 1 px jitter)
        this.dragResize(drag, moveEvent, dx, dy, free);
      } else if (drag.mode === 'rotate') {
        if (!drag.moved) return;   // (not before the pointer really moves: a typed 12.5° stays)
        this.dragRotate(drag, moveEvent);
      } else this.dragMoveBy(drag, moveEvent, dx, dy, free);
      this.drawSelection();
    },
    /** A resize step: the side or corner you drag moves, the opposite one stays (Ctrl: the middle stays); a group's members scale along. */
    dragResize(drag, moveEvent, dx, dy, free) {
      const { element, start, turn, dir, members, groupStart } = drag;
      // A corner of a picture keeps its proportions (Shift frees them); of anything else Shift keeps them. A text without a
      // height of its own keeps growing with its text, until you drag its top or bottom (or a corner downwards)
      const sx = dir.includes('e') ? 1 : dir.includes('w') ? -1 : 0, sy = dir.includes('s') ? 1 : dir.includes('n') ? -1 : 0;
      const local = { x: dx * turn.cos + dy * turn.sin, y: -dx * turn.sin + dy * turn.cos };
      const fromMiddle = moveEvent.ctrlKey || moveEvent.metaKey, factor = fromMiddle ? 2 : 1;
      const corner = sx !== 0 && sy !== 0;
      const keepRatio = corner && (start.keepsRatio ? !moveEvent.shiftKey : moveEvent.shiftKey);
      const scaleText = corner && start.scalesText && !moveEvent.altKey;
      const matched = [];
      if (start.scalesText) this.restoreDragText(drag);   // (Alt may have changed since the last move)
      if (scaleText) this.dragScaleText(drag, local, sx, sy, factor);
      else this.dragResizeBox(drag, { local, sx, sy, factor, corner, keepRatio, free, matched });
      // keep the opposite side in place (for a turned element: along its own sides)
      const newWidth = element.offsetWidth, newHeight = element.offsetHeight;
      const shiftX = fromMiddle ? 0 : (sx || 1) * (newWidth - start.outerWidth) / 2, shiftY = fromMiddle ? 0 : (sy || 1) * (newHeight - start.outerHeight) / 2;
      const middleX = start.left + start.outerWidth / 2 + shiftX * turn.cos - shiftY * turn.sin;
      const middleY = start.top + start.outerHeight / 2 + shiftX * turn.sin + shiftY * turn.cos;
      element.style.setProperty('--x', Math.round(middleX - newWidth / 2) + 'px');
      element.style.setProperty('--y', Math.round(middleY - newHeight / 2) + 'px');
      if (members) {
        const scaleX = (this.freeValue(element, '--w') || groupStart.w) / groupStart.w, scaleY = (this.freeValue(element, '--h') || groupStart.h) / groupStart.h;
        members.forEach(({ child, x, y, w, h }) => {
          child.style.setProperty('--x', Math.round(x * scaleX) + 'px');
          child.style.setProperty('--y', Math.round(y * scaleY) + 'px');
          child.style.setProperty('--w', Math.max(4, Math.round(w * scaleX)) + 'px');
          if (h) child.style.setProperty('--h', Math.max(4, Math.round(h * scaleY)) + 'px');
        });
      }
      this.showDragReadout(drag, moveEvent, Math.round(this.freeValue(element, '--w') || newWidth) + ' × ' + Math.round(this.freeValue(element, '--h') || parseFloat(getComputedStyle(element).height) || newHeight) + (matched.length ? '   = ' + matched.join(', ') : ''));
    },
    /** A corner of a text box: the whole text grows or shrinks, its box, its own height (if any) and its letters by the same factor. */
    dragScaleText(drag, local, sx, sy, factor) {
      const { element, start } = drag;
      // the corner follows the pointer, as a picture's does: across or down, whichever reaches further (so a drag
      // straight down scales it too)
      const across = start.outerWidth || start.width, down = start.outerHeight || start.fullHeight;
      const scale = clamp(Math.abs(local.x) * down >= Math.abs(local.y) * across ? 1 + factor * sx * local.x / across : 1 + factor * sy * local.y / down, .2, 8);
      if (Math.abs(scale - 1) < .005) return;   // (back where it started: nothing changes, so no undo step either)
      // the size in % with decimals (as Text size writes it); the box follows the size the letters really got, rounded up,
      // so a full line never wraps; a box without a width of its own (a label) keeps fitting its words
      const percent = Math.max(10, Math.round(start.fontPx * scale / start.parentFontPx * 10000) / 100);
      element.style.fontSize = percent + '%';
      element.removeAttribute('data-text-size');   // (scaled by a corner: a size of its own)
      const ratio = (percent / 100 * start.parentFontPx) / start.fontPx;
      if (start.inline.w) element.style.setProperty('--w', Math.max(40, Math.ceil(start.width * ratio)) + 'px');
      if (start.height) element.style.setProperty('--h', Math.max(4, Math.ceil(start.height * ratio)) + 'px');
    },
    /** The box only: a new width and height on the grid, kept in proportion, or matched to another element's size (said in `matched`). */
    dragResizeBox(drag, { local, sx, sy, factor, corner, keepRatio, free, matched }) {
      const { element, start } = drag;
      const onGrid = value => free ? Math.round(value) : Math.round(value / CONFIG.editor.gridPx) * CONFIG.editor.gridPx;
      if (corner && Math.abs(local.y) > 4) drag.heightTouched = true;
      let width = start.width + sx * local.x * factor, height = start.fullHeight + sy * local.y * factor;
      if (keepRatio) {
        const ratio = start.width / start.fullHeight;
        if (Math.abs(local.x) >= Math.abs(local.y) * ratio) height = width / ratio; else width = height * ratio;
        if (width < 40) { width = 40; height = 40 / ratio; }
      } else {
        width = onGrid(width);
        height = onGrid(height);
      }
      // the same width or height as another element (Alt or Snap off: not); the size readout says which
      if (!free && !keepRatio) {
        // --w / --h are the sizes inside padding and border: the whole box is that plus this element's own padding and border
        const extra = { width: start.outerWidth - start.width, height: start.outerHeight - start.boxHeight };
        const same = (value, key) => drag.sizeTargets.find(target => Math.abs(target[key] - (value + extra[key])) < CONFIG.editor.snapPx);
        const getsHeight = sy !== 0 && (start.height || !corner || drag.heightTouched);   // (a text that grows with its text gets no height from this)
        const sameWidth = sx && same(width, 'width'), sameHeight = getsHeight && same(height, 'height');
        if (sameWidth) { width = sameWidth.width - extra.width; matched.push(ui('editor.sameWidth', { label: sameWidth.label })); }
        if (sameHeight) { height = sameHeight.height - extra.height; matched.push(ui('editor.sameHeight', { label: sameHeight.label })); }
      }
      if (sx) element.style.setProperty('--w', Math.max(40, Math.round(width)) + 'px');
      const ownHeight = sy !== 0 && (start.height || !corner || (keepRatio ? !start.keepsRatio || element.hasAttribute('data-keep-ratio') : drag.heightTouched));   // (a picture's height follows its width; Keeps its proportions sets both)
      if (ownHeight) element.style.setProperty('--h', Math.max(4, Math.round(height)) + 'px');
      else if (!start.height) element.style.removeProperty('--h');
    },
    /** A turn step: whole degrees from the middle; Shift: steps of 15°; close to 0°, 45°, 90° … it snaps there (Alt: not). */
    dragRotate(drag, moveEvent) {
      const { element, middle, rotation, rotateLabel } = drag;
      let angle = rotation.from + (Math.atan2(moveEvent.clientY - middle.y, moveEvent.clientX - middle.x) - rotation.start) * 180 / Math.PI;
      angle = ((angle % 360) + 540) % 360 - 180;   // -180 … 180
      angle = moveEvent.shiftKey ? Math.round(angle / 15) * 15 : Math.round(angle);
      const straight = Math.round(angle / 45) * 45;   // close to 0°, 45°, 90° …: there (Alt: not)
      if (!moveEvent.shiftKey && !moveEvent.altKey && Math.abs(angle - straight) <= CONFIG.editor.rotateSnapDegrees) angle = straight;
      if (angle === -180) angle = 180;
      element.style.rotate = angle ? angle + 'deg' : '';
      if (rotateLabel) rotateLabel.dataset.angle = angle + '°';
    },
    /** A move step: snapped to the grid, the middle and other elements (Alt: not), Shift keeps it across or up and down; the selected others go along. */
    dragMoveBy(drag, moveEvent, dx, dy, free) {
      const { element, start } = drag;
      const along = moveEvent.shiftKey ? (Math.abs(dx) >= Math.abs(dy) ? { x: dx, y: 0 } : { x: 0, y: dy }) : { x: dx, y: dy };
      const snapped = free ? (this.showGuides(null, null), { x: start.left + along.x, y: start.top + along.y }) : this.snap(start.left + along.x, start.top + along.y, element.offsetWidth, element.offsetHeight, drag.others, drag.sceneBox, drag.anchors);
      if (moveEvent.shiftKey) { if (!along.x) snapped.x = start.left; if (!along.y) snapped.y = start.top; }
      element.style.setProperty('--x', Math.round(snapped.x) + 'px');
      element.style.setProperty('--y', Math.round(snapped.y) + 'px');
      // the other elements of a Shift+click group move along
      const movedX = Math.round(snapped.x) - start.left, movedY = Math.round(snapped.y) - start.top;
      drag.followers.forEach(({ other, x, y }) => { other.style.setProperty('--x', Math.round(x + movedX) + 'px'); other.style.setProperty('--y', Math.round(y + movedY) + 'px'); });
      if (drag.moved) this.showDragReadout(drag, moveEvent, 'X ' + Math.round(snapped.x) + '   Y ' + Math.round(snapped.y));
    },
    /** The end of a drag: the bar and guides back, a recorded keyframe, copies and unlinked arrows settled, no empty undo step, then everything redrawn. */
    dragEnd(drag) {
      const { element, mode, start, rotation, copies, connected, together, freeFirst, members, moved } = drag;
      if (editor.element) editor.element.classList.remove('is-moving', 'is-dragging-handle');   // a body drag (armBodyDrag), any drag
      requestAnimationFrame(() => editorCommands.placeBar());   // the selection bar comes back where the element is now
      if (drag.readout) drag.readout.hidden = true;
      this.showGuides(null, null);
      if (drag.rotateLabel) delete drag.rotateLabel.dataset.angle;
      if (!element.getAttribute('style')) element.removeAttribute('style');
      if (moved && editorMotion.records(mode)) {   // Record (section 20b): the move becomes a keyframe at the playhead
        editor.history.pop();   // that keyframe is the undo step
        editorMotion.recordDrag(element, mode, { left: start.left, top: start.top, rotate: rotation.from, styleRotate: rotation.from }, drag.styleBefore);
        return;
      }
      const stayed = this.freeValue(element, '--x') === start.left && this.freeValue(element, '--y') === start.top;
      if (!moved || stayed) copies.forEach(copy => copy.remove());   // the copies and their line breaks
      if (!moved && connected) element.setAttribute('data-connect', connected);
      if (moved && connected) showToast(ui('editor.connectUnlinked'));
      if (!moved && (together.length || freeFirst)) { editor.history.pop(); editor.renderAll(); return; }   // pressed and let go: they stay in the layout
      if (moved && together.length) showToast(ui('editor.groupFreedToMove'));
      // a click on a handle, or back where it started with nothing else changed (no copies, no blocks placed freely, no arrow
      // unlinked): no empty undo step
      const othersUnchanged = drag.alsoChanged.every((other, index) => (other.getAttribute('style') || '') === drag.othersBefore[index]);
      const copiesKept = copies.some(copy => copy.isConnected);
      if ((element.getAttribute('style') || '') === drag.styleBefore && othersUnchanged && (!moved || (!copiesKept && !together.length && !connected))) { editor.history.pop(); this.drawSelection(); return; }
      this.selectedPath = this.pathOf(element);   // a copy in front of it changes its place in the file
      if (mode === 'resize') editorTools.refit(element);   // Keep fitting: its text fills the new size
      if (mode === 'resize' && members) members.forEach(({ child }) => editorTools.refit(child));   // (and the texts of a group that was resized)
      this.writeBack();
      editor.renderSlideList();
      editor.renderPanel();
    },
    /** Snaps to the grid, to the middle of the slide and to the edges and middles of other free elements and of the
        slide's own blocks (`anchors`); equal gaps only between free elements. */
    snap(x, y, width, height, others, sceneBox, anchors = []) {
      const grid = CONFIG.editor.gridPx, reach = CONFIG.editor.snapPx / (this.scale || 1);   // (the reach is in screen pixels: the same feel at any zoom)
      // on the slide's grid (the one Grid shows), also for an element whose --x / --y count from a card or the layout column
      const onGrid = (value, offset) => Math.round((value + offset) / grid) * grid - offset;
      let result = { x: onGrid(x, sceneBox.left), y: onGrid(y, sceneBox.top) };
      let guideX = null, guideY = null;
      const boxes = others.concat(anchors);
      const own = this.userGuides();   // your own guides (under the canvas: ┃ ━)
      const linesX = [CONFIG.stage.width / 2 - sceneBox.left].concat(own.filter(guide => guide.axis === 'x').map(guide => guide.at - sceneBox.left), ...boxes.map(o => [o.left - sceneBox.left, o.left - sceneBox.left + o.width / 2, o.left - sceneBox.left + o.width]));
      const linesY = [CONFIG.stage.height / 2 - sceneBox.top].concat(own.filter(guide => guide.axis === 'y').map(guide => guide.at - sceneBox.top), ...boxes.map(o => [o.top - sceneBox.top, o.top - sceneBox.top + o.height / 2, o.top - sceneBox.top + o.height]));
      // the closest line wins (an edge, the middle or the far edge of the element on it)
      const nearest = (lines, value, size) => { let best = null; [0, size / 2, size].forEach(offset => lines.forEach(line => { const gap = Math.abs(value + offset - line); if (gap < reach && (!best || gap < best.gap)) best = { gap, line, offset }; })); return best; };
      const bx = nearest(linesX, x, width), by = nearest(linesY, y, height);
      if (bx) { result.x = bx.line - bx.offset; guideX = bx.line; }
      if (by) { result.y = by.line - by.offset; guideY = by.line; }
      // equal spacing: between its two neighbours, or the same gap as the neighbour has to the next one (also shown)
      const gaps = [];
      if (guideX === null) this.snapSpacing(result, 'x', x, width, height, others, sceneBox, reach, gaps);
      if (guideY === null) this.snapSpacing(result, 'y', y, width, height, others, sceneBox, reach, gaps);
      this.showGuides(guideX === null ? null : guideX + sceneBox.left, guideY === null ? null : guideY + sceneBox.top, gaps);
      return result;
    },
    /** Equal gaps along one axis ('x' or 'y') with the free elements on the same line; changes `result`, adds the gaps to show. */
    snapSpacing(result, axis, raw, width, height, others, sceneBox, reach, gaps) {
      const x = axis === 'x';
      const size = x ? width : height;
      const start = raw + (x ? sceneBox.left : sceneBox.top);   // where the pointer puts it (not grid-rounded), in stage pixels like the others' boxes
      const crossStart = x ? result.y + sceneBox.top : result.x + sceneBox.left, crossSize = x ? height : width;
      const box = o => ({ from: x ? o.left : o.top, to: x ? o.left + o.width : o.top + o.height, crossFrom: x ? o.top : o.left, crossTo: x ? o.top + o.height : o.left + o.width });
      const line = others.map(box).filter(o => o.crossFrom < crossStart + crossSize && o.crossTo > crossStart);   // on the same row (or column)
      const before = line.filter(o => o.to <= start + reach).sort((a, b) => b.to - a.to);
      const after = line.filter(o => o.from >= start + size - reach).sort((a, b) => a.from - b.from);
      const candidates = [];
      if (before[0] && after[0] && after[0].from - before[0].to - size > 0) candidates.push({ at: (before[0].to + after[0].from - size) / 2, show: [[before[0].to, null], [null, after[0].from]] });   // in the middle
      if (before[0] && before[1]) { const gap = before[0].from - before[1].to; if (gap > 0) candidates.push({ at: before[0].to + gap, show: [[before[1].to, before[0].from], [before[0].to, null]] }); }
      if (after[0] && after[1]) { const gap = after[1].from - after[0].to; if (gap > 0) candidates.push({ at: after[0].from - gap - size, show: [[after[0].to, after[1].from], [null, after[0].from]] }); }
      const best = candidates.filter(c => Math.abs(c.at - start) < reach).sort((a, b) => Math.abs(a.at - start) - Math.abs(b.at - start))[0];
      if (!best) return;
      const at = Math.round(best.at);
      if (x) result.x = at - sceneBox.left; else result.y = at - sceneBox.top;
      const middle = crossStart + crossSize / 2;
      best.show.forEach(([from, to]) => gaps.push({ axis, from: from === null ? at + size : from, to: to === null ? at : to, middle }));
    },
