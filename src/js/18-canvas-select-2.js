//@ Section 18: editorCanvas methods for layout items (free placement of several, pictures and blocks in a layout, reordering by a drag), second half of 18-canvas-select.
//@ inside: const editorCanvas = { ... } (from 18-canvas-outline)
//@ uses: editor, editorTools, editorLayers, CONFIG, editorMotion, stage, showToast, editorCommands, clamp (from 17-editor-core-editor, 19-tools-animations-2, 20-editor-extras, 01-config, 20b-editor-motion, 02-state, 03c-interface, 20c-commands-menus, 03-helpers)
//@ where: editor-only
    /** Places several layout items freely at once, each exactly where it is now: all measured first (one leaving the
        layout moves the others up), then placed, then put right once more. */
    freeTogether(items) {
      const measured = items.map(item => this.measureForFree(item));
      measured.forEach(entry => this.setFree(entry.item, true, entry));
      measured.forEach(({ item, box }) => {
        const now = this.measureForFree(item).box;
        if (Math.abs(now.left - box.left) >= .5) item.style.setProperty('--x', Math.round(this.freeValue(item, '--x') + box.left - now.left) + 'px');
        if (Math.abs(now.top - box.top) >= .5) item.style.setProperty('--y', Math.round(this.freeValue(item, '--y') + box.top - now.top) + 'px');
      });
    },
    /** An item's box and CSS width as setFree needs them, measured without its turn. */
    measureForFree(item) {
      const rotation = item.style.rotate;
      item.style.rotate = '';
      const box = this.boxInStage(item), contentWidth = parseFloat(getComputedStyle(item).width) || box.width;
      item.style.rotate = rotation;
      return { item, box, contentWidth };
    },
    /** A picture or video in the layout: its four corners show, and a corner drag places it freely first (startDrag), so a
        basic user can size it as in any slide program without knowing Place freely. */
    canFreeResize(element) {
      return !!element && !this.isFree(element) && !editorLayers.isLocked(element) && !element.closest('[data-group]') &&
        element.parentElement !== this.scene && (element.matches('.image-frame, .video-frame') || (element.matches('img, video') && !element.parentElement.matches('.image-frame, .video-frame')));
    },
    /** A block in the slide's own column (no layout box to reorder in): a drag places it freely first (startDrag), one undo step. */
    canFreeMove(element) {
      return !!element && !this.isFree(element) && !editorLayers.isLocked(element) && !element.closest('[data-group]') &&
        element.parentElement === this.scene && !element.matches('.speaker-notes, [data-fx-runtime]');
    },
    /** A block that lies in a layout (not the slide's own column, not the slide itself): it can move to another place there. */
    canReorder(element) {
      return !!element && !!element.parentElement && element.parentElement !== this.scene && this.scene.contains(element.parentElement) && !element.matches('.speaker-notes, .slide-footer, td, th, table.data-table :is(thead, tbody, tfoot, tr)');
    },
    /** Drags a block in the layout: a line shows where it goes among the blocks next to it; pulled out of the box that holds
        it a dashed box shows where it lands, placed freely. Alt or Ctrl at the start leaves a copy (the original stays). Esc cancels; a click (no move) does nothing. */
    startReorder(downEvent) {
      downEvent.preventDefault();
      const element = this.selected;
      if (!element || this.isFree(element) || !this.canReorder(element) || editorLayers.refuses([element])) return false;
      this.finishTyping();
      const copying = (downEvent.altKey || downEvent.ctrlKey || downEvent.metaKey) && !editorLayers.refusesInto(element);   // (Alt during the drag no longer places freely: pull it out of its box for that)
      const parent = element.parentElement;
      const overlay = this.stageElement.querySelector('.editor-overlay');
      const line = overlay.querySelector('.editor-insert-line'), dropBox = overlay.querySelector('.editor-drop-box');
      const startBox = this.boxInStage(element), parentBox = this.boxInStage(parent);
      const others = Array.from(parent.children).filter(node => node !== element && !this.isFree(node) && !node.matches('.speaker-notes, [data-editor-hidden], [aria-hidden="true"]') && node.getClientRects().length)   // (a layout's drawn decoration is no place to drop)
        .map(node => ({ node, box: this.boxInStage(node) }));
      const thickness = 4 / this.scale, reach = downEvent.pointerType === 'touch' ? Math.max(CONFIG.editor.detachPx, 64 / this.scale) : CONFIG.editor.detachPx;   /* (a finger wobbles: a wider margin before the block leaves the layout) */
      let moved = false, drop = null;   // drop: { node, before } or { free: true }
      element.classList.add('is-editor-dragged');
      const show = (node, style) => { node.hidden = false; Object.assign(node.style, style); };
      const keepOnSlide = (dx, dy) => [clamp(startBox.left + dx, 0, Math.max(0, CONFIG.stage.width - startBox.width)) - startBox.left, clamp(startBox.top + dy, 0, Math.max(0, CONFIG.stage.height - startBox.height)) - startBox.top];   // (placed freely, the block stays inside the slide: a finger's drop never hangs off its edge)
      const onMove = moveEvent => {
        if (moveEvent.pointerType === 'mouse' && !(moveEvent.buttons & 1)) { cancel(); return; }   // its release was lost (outside the window)
        if (!moved && Math.abs(moveEvent.clientX - downEvent.clientX) + Math.abs(moveEvent.clientY - downEvent.clientY) < 5) return;
        if (!moved) { moved = true; editor.element.classList.add('is-moving'); }
        if (copying) this.copyBadge(moveEvent);   // (a "+" beside the pointer: this drag leaves a copy)
        const point = this.stagePoint(moveEvent);
        const [dx, dy] = keepOnSlide((moveEvent.clientX - downEvent.clientX) / this.scale, (moveEvent.clientY - downEvent.clientY) / this.scale);
        const outside = point.x < parentBox.left - reach || point.x > parentBox.left + parentBox.width + reach || point.y < parentBox.top - reach || point.y > parentBox.top + parentBox.height + reach;
        if (!outside && !others.length && Math.hypot(dx, dy) < reach) {   // (alone in its box: a wobble leaves it in place, a real drag places it freely)
          drop = null; line.hidden = true; dropBox.hidden = true;
          return;
        }
        if (outside || !others.length) {
          drop = { free: true };
          line.hidden = true;
          show(dropBox, { left: startBox.left + dx + 'px', top: startBox.top + dy + 'px', width: startBox.width + 'px', height: startBox.height + 'px' });
          dropBox.dataset.label = ui(copying ? 'editor.dropCopyFreely' : 'editor.dropPlaceFreely');
          return;
        }
        const target = this.reorderTarget(others, startBox, point);
        if (this.reorderKeepsPlace(others.map(other => other.node), element, target)) {   // (round 296: no other place in the layout there: a real drag places it freely where it is let go, never a silent nothing)
          line.hidden = true;
          drop = Math.hypot(dx, dy) >= Math.max(reach, 24 / this.scale) ? { free: true } : null;   // (the finger's margin, at least 24 screen px: a small drag near its own place stays in the layout)
          if (!drop) { dropBox.hidden = true; return; }
          show(dropBox, { left: startBox.left + dx + 'px', top: startBox.top + dy + 'px', width: startBox.width + 'px', height: startBox.height + 'px' });
          dropBox.dataset.label = ui(copying ? 'editor.dropCopyFreely' : 'editor.dropPlaceFreely');
          return;
        }
        dropBox.hidden = true;
        drop = { node: target.node, before: target.before };
        show(line, this.insertLineStyle(target, thickness));
      };
      const finish = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('keydown', onKey, true);
        element.classList.remove('is-editor-dragged');
        this.copyBadge(null);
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
        if (target.free) this.dropFreely(element, ...keepOnSlide((upEvent.clientX - downEvent.clientX) / this.scale, (upEvent.clientY - downEvent.clientY) / this.scale), copying);
        else this.dropInLayout(element, target, copying);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('keydown', onKey, true);
      return true;
    },
    /** Where a block dragged in the layout goes: the nearest of `others` ({ node, box }) to `point`, before or after it
        (across for blocks side by side, else up and down). Returns { node, box, before, across }. */
    reorderTarget(others, startBox, point) {
      const sameRow = (a, b) => Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top) > Math.min(a.height, b.height) / 2;
      const distance = box => Math.hypot(Math.max(box.left - point.x, 0, point.x - box.left - box.width), Math.max(box.top - point.y, 0, point.y - box.top - box.height));
      const nearest = others.reduce((best, other) => (distance(other.box) < distance(best.box) ? other : best));
      const across = others.some(other => other !== nearest && sameRow(other.box, nearest.box)) || sameRow(startBox, nearest.box);
      const box = nearest.box;
      const before = across ? point.x < box.left + box.width / 2 : point.y < box.top + box.height / 2;
      return { node: nearest.node, box, before, across };
    },
    /** True when dropping `element` at `target` ({ node, before }) leaves it where it is among `nodes` (its neighbours in the layout, in their order). */
    reorderKeepsPlace(nodes, element, target) {
      const at = nodes.filter(node => node.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).length;   // (how many neighbours come before it now)
      return nodes.indexOf(target.node) + (target.before ? 0 : 1) === at;
    },
    /** The place and size of the line that shows a reorder target ({ box, before, across }): beside the block, or over or under it. */
    insertLineStyle({ box, before, across }, thickness) {
      if (across) return { left: (before ? box.left - thickness * 2 : box.left + box.width + thickness) + 'px', top: box.top + 'px', width: thickness + 'px', height: box.height + 'px' };
      return { left: box.left + 'px', top: (before ? box.top - thickness * 2 : box.top + box.height + thickness) + 'px', width: box.width + 'px', height: thickness + 'px' };
    },
    /** A block dragged out of the layout: placed freely where it was, moved by the drag (dx, dy in slide pixels), one undo step.
        copying: a copy stays in the layout, and Ctrl+D then repeats the same move (smart duplicate). */
    dropFreely(element, dx, dy, copying) {
      const unit = this.frameOf(element);   // (a framed picture: its frame goes, or the frame would cut it away)
      if (this.turnAbove(unit)) { showToast(ui('editor.alignTurnedGroup')); return; }   // (its place would count along the turned box)
      editor.nextLabel = ui(copying ? 'editor.historyDragCopy' : 'editor.historyPlaceFreely');
      this.change(() => {
        const measured = this.measureForFree(unit);   // (before the copy goes in front of it)
        if (copying) editorLayers.leaveCopies([unit]).forEach(node => node.nodeType === Node.ELEMENT_NODE && node.removeAttribute('data-editor-home'));
        this.setFree(unit, true, measured);   // where it was, then moved by the drag
        const from = { x: this.freeValue(unit, '--x'), y: this.freeValue(unit, '--y') };
        unit.style.setProperty('--x', Math.round(from.x + dx) + 'px');
        unit.style.setProperty('--y', Math.round(from.y + dy) + 'px');
        this.selected = unit;
        if (copying) this.duplicateFrom = from;   // (the next Ctrl+D goes as far again)
      }, { rerender: true });
      editor.nextLabel = null;
      showToast(ui(copying ? 'editor.dragCopiedToast' : 'editor.placedFreelyToast'));
    },
    /** A block dropped before or after another of the layout (`target`: { node, before }), one undo step; nothing when that is where it was.
        copying: a copy goes there (selected) and the block stays where it was. */
    dropInLayout(element, target, copying) {
      if (copying) {
        editor.nextLabel = ui('editor.historyDragCopy');
        this.change(() => {
          const copy = editorCanvas.freshCopyWithRules(element);
          copy.removeAttribute('data-editor-home');
          const space = document.createTextNode((element.previousSibling && element.previousSibling.nodeType === Node.TEXT_NODE && !element.previousSibling.textContent.trim()) ? element.previousSibling.textContent : '\n');
          if (target.before) target.node.before(copy, space); else target.node.after(space, copy);   // on a line of its own in the file
          this.selected = copy;
        }, { rerender: true, appear: true });
        editor.nextLabel = null;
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
    },
