//@ Section 20e: smart placement on Insert (round 249): freeSpot, the biggest free part of the slide for a new shape or icon (pure), and smartPlace: the block placed there, a Make room chip when the slide has no room, a short ghost from the menu to the spot.
//@ uses: editor, editorCanvas, editorTools, showToast, editorLayoutChip, overlayRoom, CONFIG, ui, escapeHtml, uiIcon, motion, root, runSafely, announce (from 17-editor-core-editor, 18-editor-canvas, 20e-editor-layout-chip, 01-config, 03c-interface, 03-helpers, 05-sync, 02-state)
//@ where: editor-only
  /* ---- Smart placement on Insert (round 249) ----
     Insert › Rectangle (a shape, an icon) on a full slide used to land in the middle, over the words. Now the block goes in the middle of the biggest free part of the
     slide's safe zone, made smaller (its shape kept, never below CONFIG.editor.insertRoom.minScale) when that part is smaller than the block. When no free part holds
     CONFIG.editor.insertRoom.share of the safe zone, the block keeps its size in the middle and a chip offers Make room: the slide's words move into a left column and
     the block goes to the right one, as one undo step. Inserted from a menu, a ghost flies from the menu row to the spot in CONFIG.editor.insertFlyMs (none with reduced motion). */
  /** Round 249: the spot for a new block of `wanted` ({width, height}) on a slide of `slide` ({width, height}) with `boxes` ({left, top, width, height}, slide pixels) in the way:
      the free rectangle of the safe zone (`margin` in from the edges, `gap` kept around every box, measured on a grid of `cell` pixels) that holds the block largest (up to its own size,
      its shape kept), the biggest such rectangle when several hold it whole, the block in its middle. Returns { x, y, width, height, room }: room is false when no free rectangle
      holds the block whole or `share` of the safe zone, or the block would be smaller than `minScale`; then the block keeps its size in the middle of the safe zone. */
  function freeSpot(slide, boxes, wanted, { margin = 40, gap = 16, cell = 20, share = 0.12, minScale = 0.35 } = {}) {
    const zone = { left: margin, top: margin, width: Math.max(cell, slide.width - margin * 2), height: Math.max(cell, slide.height - margin * 2) };
    const columns = Math.max(1, Math.floor(zone.width / cell)), rows = Math.max(1, Math.floor(zone.height / cell)), cellWidth = zone.width / columns, cellHeight = zone.height / rows;
    const blocked = Array.from({ length: rows }, () => new Uint8Array(columns));
    boxes.forEach(box => {
      const first = Math.max(0, Math.floor((box.left - gap - zone.left) / cellWidth)), last = Math.min(columns - 1, Math.ceil((box.left + box.width + gap - zone.left) / cellWidth) - 1);
      const top = Math.max(0, Math.floor((box.top - gap - zone.top) / cellHeight)), bottom = Math.min(rows - 1, Math.ceil((box.top + box.height + gap - zone.top) / cellHeight) - 1);
      for (let row = top; row <= bottom; row++) for (let column = first; column <= last; column++) blocked[row][column] = 1;
    });
    const width = Math.max(1, wanted.width), height = Math.max(1, wanted.height);
    let best = null;
    const consider = (row, left, right, tall) => {   // (a free rectangle: columns left to right - 1, the `tall` rows ending at `row`)
      const box = { left: zone.left + left * cellWidth, top: zone.top + (row - tall + 1) * cellHeight, width: (right - left) * cellWidth, height: tall * cellHeight };
      const scale = Math.min(1, box.width / width, box.height / height), area = box.width * box.height, fit = Math.round(scale * 100);
      if (!best || fit > best.fit || (fit === best.fit && area > best.area)) best = { box, scale, area, fit };
    };
    const heights = new Array(columns).fill(0);
    for (let row = 0; row < rows; row++) {   // (the largest rectangles of free cells: each row's histogram of free cells above it, with a stack)
      for (let column = 0; column < columns; column++) heights[column] = blocked[row][column] ? 0 : heights[column] + 1;
      const stack = [];
      for (let column = 0; column <= columns; column++) {
        const tall = column < columns ? heights[column] : 0;
        while (stack.length && heights[stack[stack.length - 1]] >= tall) {
          const at = stack.pop(), left = stack.length ? stack[stack.length - 1] + 1 : 0;
          if (heights[at] > 0) consider(row, left, column, heights[at]);
        }
        stack.push(column);
      }
    }
    if (!best || (best.scale < 1 && best.area < zone.width * zone.height * share) || best.scale < minScale) {   // (round 251: a free part where the shape fits whole is room, however small a share of the slide)
      return { x: Math.round(zone.left + Math.max(0, zone.width - width) / 2), y: Math.round(zone.top + Math.max(0, zone.height - height) / 2), width: Math.round(width), height: Math.round(height), room: false };
    }
    const size = { width: width * best.scale, height: height * best.scale };
    return { x: Math.round(best.box.left + (best.box.width - size.width) / 2), y: Math.round(best.box.top + (best.box.height - size.height) / 2), width: Math.round(size.width), height: Math.round(size.height), room: true };
  }
  const smartPlace = {
    holdTip: false,   // true while a block that found no room is inserted: the element's first-time tip waits (one tip at a time: the Make room chip comes)
    from: null,   // { rect, at }: the menu row (or gallery tile) a block was just inserted from (screen pixels; at: when), for the ghost
    /** True for a new block that smart placement places (a shape or an icon: a box of its own width and height). */
    takes(element) { return !!element && element.matches('.shape.is-free, .icon-badge.is-free, .icon-art.is-free') && editorCanvas.freeValue(element, '--h') > 0; },
    /** Remembers the menu row or tile `element` a block is inserted from (the ghost starts there). */
    remember(element) { this.from = element && element.getClientRects().length ? { rect: element.getBoundingClientRect(), at: Date.now() } : null; },
    /** The spot for a new free `element` on the open slide (freeSpot with the slide's blocks in the way); null when there is no slide. */
    spotFor(element, size) {
      if (!editorCanvas.scene) return null;
      const { slide, blocks } = editorCanvas.freeObstacles(element);
      return freeSpot({ width: slide.width, height: slide.height }, blocks, size, CONFIG.editor.insertRoom);
    },
    /** Places a just inserted `element` (inside the change of insertBlock): the biggest free part, smaller when needed; true when it found room (false: Make room is offered after the change). */
    place(element) {
      if (!editorCanvas.scene || !element.isConnected || !this.takes(element)) return true;
      const own = { width: editorCanvas.freeValue(element, '--w'), height: editorCanvas.freeValue(element, '--h') }, spot = this.spotFor(element, own);
      if (!spot) return true;
      this.moveTo(element, spot);
      this.holdTip = !spot.room;
      return spot.room;
    },
    /** Sets the free `element`'s place and size to `spot` (slide pixels; its --x and --y count from its parent). */
    moveTo(element, spot) {
      const slide = editorCanvas.boxInStage(editorCanvas.scene), parent = element.parentElement === editorCanvas.scene ? null : element.parentElement && editorCanvas.boxInStage(element.parentElement);
      element.style.setProperty('--w', spot.width + 'px');
      element.style.setProperty('--h', spot.height + 'px');
      element.style.setProperty('--x', Math.round(spot.x - (parent ? parent.left - slide.left : 0)) + 'px');
      element.style.setProperty('--y', Math.round(spot.y - (parent ? parent.top - slide.top : 0)) + 'px');
    },
    /** After the insert: the ghost from the menu row (when there was one a moment ago), and the Make room chip when the slide had no room. */
    after(element, room) {
      const from = this.from && Date.now() - this.from.at < 1500 ? this.from.rect : null;
      this.from = null;
      this.holdTip = false;
      if (!element || !element.isConnected) return;
      if (from) requestAnimationFrame(() => runSafely('insert ghost', () => this.fly(from, element)));
      if (!room) this.offerRoom(element);
    },
    /** A dashed ghost that flies from `from` (a menu row, screen pixels) to the new `element` in CONFIG.editor.insertFlyMs; none with reduced motion. */
    fly(from, element) {
      if (motion.reduced || root.classList.contains('calm-motion') || !element.isConnected || !editor.element) return;
      const to = element.getBoundingClientRect();
      if (!to.width || !to.height) return;
      const ghost = document.createElement('div');
      ghost.className = 'editor-insert-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      Object.assign(ghost.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' });
      editor.element.appendChild(ghost);
      const scaleX = Math.max(0.05, from.width / to.width), scaleY = Math.max(0.05, from.height / to.height);
      const start = 'translate(' + Math.round(from.left - to.left) + 'px, ' + Math.round(from.top - to.top) + 'px) scale(' + scaleX + ', ' + scaleY + ')';
      const flight = ghost.animate([{ transform: start, opacity: 0.9 }, { transform: 'none', opacity: 0.6 }], { duration: CONFIG.editor.insertFlyMs, easing: 'cubic-bezier(.2, .7, .3, 1)' });
      flight.onfinish = flight.oncancel = () => ghost.remove();
    },
    /** The chip of a block that found no room: Make room (the words to a left column, the block to the right one, one undo step) or ×. */
    offerRoom(element) {
      const canvas = editor.element && editor.element.querySelector('.editor-canvas'), content = editorCanvas.scene && editorCanvas.scene.querySelector(':scope > .content');
      if (!canvas || !content || !canvas.getClientRects().length) return;
      editorLayoutChip.hide();   // (one tip at a time)
      const path = editorCanvas.pathOf(element), name = editor.selected && editor.selected.getAttribute('data-name');
      const chip = document.createElement('div');
      chip.className = 'editor-layout-chip editor-room-chip';
      chip.setAttribute('role', 'status');
      chip.innerHTML = '<span title="' + escapeHtml(ui('editor.roomNone')) + '">' + escapeHtml(ui('editor.roomNone')) + '</span><button type="button" class="editor-room-make" title="' + escapeHtml(ui('editor.roomMakeTooltip')) + '">' + uiIcon('panelRight') + '<span>' + escapeHtml(ui('editor.roomMake')) + '</span></button>' +
        '<button type="button" class="is-icon" title="' + escapeHtml(ui('editor.chipHide')) + '" aria-label="' + escapeHtml(ui('editor.chipHide')) + '">' + uiIcon('close') + '</button>';
      chip.querySelector('.editor-room-make').addEventListener('click', () => { editorLayoutChip.hide(); runSafely('make room', () => this.makeRoom(name, path)); });
      chip.querySelector('.is-icon').addEventListener('click', () => editorLayoutChip.hide());
      canvas.appendChild(chip);
      overlayRoom.settle();
      clearTimeout(editorLayoutChip.timer);   // (round 250: no timer: it stays until the next change or another selection; Arrange › Make room does the same later)
      const away = () => { if (!chip.isConnected) { document.removeEventListener('editor-selection', away); return; } const now = editorCanvas.selected; if (!now || !now.isConnected || String(editorCanvas.pathOf(now)) !== String(path)) { editorLayoutChip.hide(); document.removeEventListener('editor-selection', away); } };
      document.addEventListener('editor-selection', away);
    },
    /** True when the free block `element` (a shape or an icon) lies over words of the slide's content: Arrange › Make room is offered then. */
    overText(element) {
      const content = editorCanvas.scene && editorCanvas.scene.querySelector(':scope > .content');
      if (!this.takes(element) || !content || content.contains(element)) return false;
      const box = element.getBoundingClientRect(), range = document.createRange(), walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        range.selectNodeContents(node);
        if (Array.from(range.getClientRects()).some(line => line.right > box.left && line.left < box.right && line.bottom > box.top && line.top < box.bottom)) return true;
      }
      return false;
    },
    /** True when the slide's content still fits on the slide as Make room's left column (tried on the canvas and put back at once; content that ran off already does not count). */
    roomFits() {
      const content = editorCanvas.scene && editorCanvas.scene.querySelector(':scope > .content');
      if (!content || editorCanvas.contentOverflows()) return true;
      const slide = editorCanvas.boxInStage(editorCanvas.scene), padding = parseFloat(getComputedStyle(editorCanvas.scene).paddingLeft) || 64, style = content.getAttribute('style');
      content.style.setProperty('width', Math.round((slide.width - padding * 2 - 48) / 2) + 'px');
      content.style.setProperty('justify-self', 'start');
      const fits = !editorCanvas.contentOverflows();
      if (style === null) content.removeAttribute('style'); else content.setAttribute('style', style);
      return fits;
    },
    /** Make room: the slide's content becomes the left column (half the slide less a gap) and the block at `path` goes to the free right part, as one undo step named Make room. */
    makeRoom(name, path) {
      if (!editorCanvas.scene || !editor.selected || editor.selected.getAttribute('data-name') !== name) return;
      const first = editorCanvas.elementAtPath(path);
      if (!first || !editorCanvas.scene.querySelector(':scope > .content') || !this.takes(first)) return;
      if (!this.roomFits()) {   // (round 255: three cards or numbers in half the width ran off the slide: the block goes to a slide of its own instead, on a click)
        showToast(ui('editor.roomNoFit'), null, { label: ui('cmd.overflowNewSlide'), run: () => { const block = editorCanvas.scene && editor.selected && editor.selected.getAttribute('data-name') === name && editorCanvas.elementAtPath(path); if (block) editorTools.moveToNewSlide(block); } });
        return;
      }
      editor.nextLabel = ui('editor.roomMake');
      try {
        editorCanvas.change(() => {
          const element = editorCanvas.elementAtPath(path), content = editorCanvas.scene && editorCanvas.scene.querySelector(':scope > .content');   // (round 250: looked up again: change() ends the typing first, which may draw the slide again)
          if (!element || !content || !this.takes(element)) return;
          const own = { width: editorCanvas.freeValue(element, '--w'), height: editorCanvas.freeValue(element, '--h') };
          const slide = editorCanvas.boxInStage(editorCanvas.scene), padding = parseFloat(getComputedStyle(editorCanvas.scene).paddingLeft) || 64;
          content.style.setProperty('width', Math.round((slide.width - padding * 2 - 48) / 2) + 'px');
          content.style.setProperty('justify-self', 'start');
          const spot = this.spotFor(element, own);
          if (spot) this.moveTo(element, spot);
          editorCanvas.selected = element;
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      announce(ui('editor.roomMade'), true);
    },
  };
