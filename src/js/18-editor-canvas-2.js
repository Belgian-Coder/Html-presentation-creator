//@ Section 18: editorCanvas methods for scrolling, fitting, typing, inserting blocks and pictures, second half of 18-editor-canvas.
//@ inside: const editorCanvas = { ... } (from 18-editor-canvas-show)
//@ uses: editor, editorTools, runSafely, stage, CONFIG, editorLanguages, resolveAssets, editorLayers, parseCountUpValue, setCountUpValue, WORD_HEADS, INK_WHOLE_BOXES, paintsBox (from 07-cover-title, 14-texts, 17-editor-core-editor, 03-helpers, 02-state, 01-config, 17-editor-languages, 18-editor-canvas, 19-tools-animations-2, 20-editor-extras)
//@ where: editor-only
    /** Scrolls the zoomed canvas (only the canvas, never the slide inside it) so the selection is in view. */
    scrollToSelection() {
      const area = this.stageElement.closest('.editor-canvas-scroll');
      const view = area.getBoundingClientRect(), box = this.selected.getBoundingClientRect();
      const margin = 16;
      const along = (start, end, viewStart, viewSize) => {   // how far to scroll: 0 when it is in view already
        if (start < viewStart + margin) return start - viewStart - margin;
        if (end > viewStart + viewSize - margin) return Math.min(end - viewStart - viewSize + margin, start - viewStart - margin);
        return 0;
      };
      area.scrollLeft += along(box.left, box.right, view.left, area.clientWidth);
      area.scrollTop += along(box.top, box.bottom, view.top, area.clientHeight);
    },
    /** The screen box of the canvas above the notes or the timeline under the slide (the whole canvas when neither is open): where floating bars may go. */
    slideArea() {
      const canvas = this.stageElement.closest('.editor-canvas'), box = canvas.getBoundingClientRect(), scroll = canvas.querySelector('.editor-canvas-scroll');
      const below = editor.element && (editor.element.classList.contains('has-notes-pane') || editor.element.classList.contains('timeline-open')) && scroll ? Math.min(box.bottom, scroll.getBoundingClientRect().bottom) : box.bottom;
      return { left: box.left, right: box.right, width: box.width, top: box.top, bottom: below, height: below - box.top };
    },
    /** Fits the slide again only when the canvas area has another size than at the last fit (the window edge dragged, a dock opened); true when it did. */
    refitIfResized() {
      const area = this.stageElement && this.stageElement.closest('.editor-canvas-scroll');
      if (!area || area.offsetWidth + 'x' + area.offsetHeight === this.fitSize) return false;
      this.fit();
      return true;
    },
    /** Scales the slide to fit the canvas area (at the zoom chosen). */
    fit() {
      const box = this.stageElement.parentElement;
      const area = this.stageElement.closest('.editor-canvas-scroll');   // its outer size: the scroll bars of a zoomed slide do not count
      this.fitSize = area.offsetWidth + 'x' + area.offsetHeight;   // (refitIfResized compares with it)
      const scale = Math.min((area.offsetWidth - 32) / CONFIG.stage.width, (area.offsetHeight - (area.closest('.is-focus') ? 88 : 32)) / CONFIG.stage.height);   // (Focus mode: the floating bar keeps 56 px more below the slide)
      this.scale = Math.max(.1, scale) * this.zoom;
      area.classList.toggle('is-fitted', this.zoom <= 1 && scale > .1);   // (a slide that fits has nothing to scroll: a fraction of a pixel over must not bring a scroll bar, whose width then brings the other one)
      box.style.width = CONFIG.stage.width * this.scale + 'px';
      box.style.height = CONFIG.stage.height * this.scale + 'px';
      this.stageElement.style.transform = 'scale(' + this.scale + ')';
      this.stageElement.style.setProperty('--editor-scale', this.scale);   // handles and readouts keep their size on screen (css/13)
      if (editorLayers.transitionPreview) editorLayers.transitionPreview.stage.style.transform = this.stageElement.style.transform;   // section 20
      area.tabIndex = area.scrollWidth > area.clientWidth + 1 || area.scrollHeight > area.clientHeight + 1 ? 0 : -1;   // (a zoomed slide scrolls: the keyboard can reach it; otherwise it is no Tab stop)
      editorTools.showZoom();
      this.drawSelection();
      editorCommands.placeTextBar();   // zoomed: the text bar stays above its words
    },
    /** Texts you can type in: elements with their own text and only inline formatting inside. */
    /** ⏭ After the one before: its own animation starts when the last one before it (on the slide, coming with the slide)
        has ended, as "After previous" in PowerPoint. Its Delay field gets that time (one undo step). */
    startAfterPrevious(element) {
      if (!element || !this.scene || editorLayers.refuses([element])) return;
      let end = 0;
      Array.from(this.scene.querySelectorAll('.reveal, [data-animation]')).forEach(other => {
        if (other === element || other.contains(element) || element.contains(other)) return;
        if (!(other.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING)) return;   // only what comes before it
        if (other.hasAttribute('data-reveal-step') || other.closest('[data-reveal-step]')) return;   // (on a click: not with the slide)
        const own = editor.animations()[other.getAttribute('data-animation')];
        if (own && own.trigger === 'click') return;
        const timing = editorTools.timingOf(other, 'slide');
        if (Number.isFinite(timing.start + timing.length)) end = Math.max(end, timing.start + timing.length);
      });
      if (!end) { showToast(ui('editor.animNothingBefore')); return; }
      editorCommands.applySetting('element', 'data-anim-field', 'delay', String(Math.round(end / 50) * 50));
      showToast(ui('editor.animAfterPreviousDone', { seconds: (Math.round(end / 50) * 50 / 1000).toFixed(2).replace(/0$/, '') }));
    },
    /** The picture's alt text: its file name without the ending (the person can describe it better later). */
    altOfFile(file) {
      const name = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      if (/^(?:img|dsc|dscn|pxl|image|images|photo|picture|scan|mvimg|pano)[\s_-]*\d{3,}\b/i.test(name)) return '';   // (round 261: a camera name with its number right after the prefix is no description; "Photo of our 2024 team" is)
      return /^(?:(?:image|images|img|dsc|dscn|pxl|photo|picture|scan|untitled|unnamed|download|test|tmp|temp|sample|file|new|pic|pasted|clipboard|blob)[\s\d()]*|(?:img \d+ wa\d+|whatsapp image|image from \w+|untitled design|screen ?shot|schermafbeelding|bildschirmfoto|capture d.?écran|captura de pantalla)\b.*|[\s\d()]*)$/i.test(name) ? '' : name;   // (a camera or screenshot name says nothing: empty, so the check asks for a description)
    },
    /** The words a pasted or dropped file gives its asset's name: the file's own name when it says something (altOfFile), else "pasted". */
    assetWordsOfFile(file) { return file.name && this.altOfFile(file) ? file.name.replace(/\.[^.]+$/, '') : 'pasted'; },
    /** True when the picture's alt is empty or was made from the name of its file (the asset is named slide-file); scene: the slide it is on (Check my slides), else the slide being edited. */
    altIsFileName(image, scene) {
      const alt = (image.getAttribute('alt') || '').trim(), base = (image.getAttribute('data-asset') || '').replace(/^img\//, '').replace(/\.[^.]+$/, '');
      const made = fileSlug(((scene || editor.selected) ? (scene || editor.selected).getAttribute('data-name') : '') + '-' + alt);
      return !alt || base === made || new RegExp('^' + made + '-\\d+$').test(base);
    },
    /** A new block (a picture, a chart ...) or a newly chosen picture in the layout: its width, or smaller until the slide's content
        fits again (a big one pushed the texts below it off the slide). Never under a fifth: a slide with no room even then gets a
        picture placed freely, a third wide, lifted onto the slide (it can be dragged where it should go). `slot`: a picture put into a
        layout's place (a placeholder, Replace): it stays in its place. A full-bleed picture is left as it is; a small picture is never
        made wider than 1.5 times its own pixels. */
    fitNewPicture(frame, slot = false) {
      if (!this.scene || !frame.isConnected || frame.matches('.is-bleed, .is-full')) return;   // (a photo behind the whole slide: the layout's own size)
      const lifts = !slot && frame.matches('.image-frame, .video-frame, .fx-webcam');   // (a picture, video or camera: free and on the slide when the layout has no room)
      const most = this.mostWidthOf(frame);   // (stage pixels; 0: not a picture, or its size is not known)
      if (this.isFree(frame)) { if (most && this.freeValue(frame, '--w') > most) frame.style.setProperty('--w', Math.round(most) + 'px'); if (lifts) this.liftFreePicture(frame); return; }
      if (!frame.matches('.image-frame, .video-frame, .fx-webcam, .qr-block, .progress-ring, .chart, svg, :has(> svg)')) return;   // (a text block only grows taller when narrower)
      if (most && /%$/.test(frame.style.width) && frame.parentElement.clientWidth && most < frame.parentElement.clientWidth * parseFloat(frame.style.width) / 100) frame.style.width = Math.floor(most / frame.parentElement.clientWidth * 10000) / 100 + '%';   // (a tiny picture stays small)
      const before = frame.style.width;
      // a full flex column or grid squeezes a frame (overflow: hidden) down to a line instead of overflowing: that counts as no room too
      const noRoom = () => this.contentOverflows() || this.squeezed(frame);
      let narrowed = false;
      for (let width = parseFloat(frame.style.width) || 50; width > 20 && noRoom(); width -= 5) { frame.style.width = (width - 5) + '%'; narrowed = true; }
      if (!noRoom() && !(lifts && narrowed && parseFloat(frame.style.width) < 40)) return;   // (a picture the room squeezed under 40% of its column is no picture: it goes free at half the slide instead)
      if (!lifts) { frame.style.width = before; return; }
      this.freePicture(frame, most);
    },
    /** A new picture placed freely: half the slide wide (a small one at most 1.5 times its own pixels, `most`), in the empty part of the slide, smaller (down to a quarter) before it lies over the words. */
    freePicture(frame, most) {
      frame.style.width = '50%';
      this.setFree(frame, true);
      const slideWidth = this.boxInStage(this.scene).width;
      frame.style.setProperty('--w', Math.round(Math.min(slideWidth / 2, most || Infinity)) + 'px');   // (half the slide wide, not half of the content box; a small picture its own size)
      this.liftFreePicture(frame, true);
      for (let step = 0; step < 6 && this.coversText(frame); step++) {   // (no free place that size: smaller, down to a quarter of the slide, before it lies over the words)
        if (this.freeValue(frame, '--w') <= slideWidth / 4) break;
        frame.style.setProperty('--w', Math.round(Math.max(slideWidth / 4, this.freeValue(frame, '--w') * 0.85)) + 'px');
        this.placeFree(frame);
      }
    },
    /** The block of the slide's content just above `at` (slide pixels, a drop point): a dropped picture goes after it (null: none above, at the end). */
    blockAbove(at) {
      const content = this.scene && this.scene.querySelector(':scope > .content');
      if (!content) return null;
      const top = this.scene.getBoundingClientRect().top;
      const above = Array.from(content.children).filter(block => !this.isFree(block) && !block.matches('.speaker-notes, style, script, template') && block.getClientRects().length && (block.getBoundingClientRect().top - top) / (this.scale || 1) < at.y);
      return above.length ? above[above.length - 1] : null;
    },
    /** The width in pixels of the picture in `frame` (0: no picture, or not loaded). */
    naturalWidthOf(frame) {
      const image = frame.matches('img') ? frame : frame.querySelector(':scope > img');
      return image && image.naturalWidth > 0 ? image.naturalWidth : 0;
    },
    /** The widest a new picture is made (1.5 times its own pixels), never so small that its short side is under 48 px (a 1 px picture is no sliver); 0: not a picture. */
    mostWidthOf(frame) {
      const image = frame.matches('img') ? frame : frame.querySelector(':scope > img'), width = this.naturalWidthOf(frame);
      return width ? Math.max(width * 1.5, Math.round(48 * Math.max(1, width / (image.naturalHeight || width)))) : 0;
    },
    /** The one place rule for a new free block of `size` ({width, height}) on a slide of `slide` ({width, height}), away from the
        boxes `blocks` ({left, top, width, height}, slide pixels: the slide's texts, line by line, and pictures): of the spots fully inside
        the slide, the one that covers the least of them; then one inside the margin, below the heading (`headingEnd`, else the first block), nearest the
        middle (or nearest `near` ({x, y}, its top left corner: where a picture was dropped)). A full slide: its emptiest part. `inMargin`: only spots inside
        the margin (a pasted picture never sits flush at the slide's edge). Returns {x, y}. */
    freeSpotFor(size, slide, blocks, margin = 40, headingEnd = null, near = null, inMargin = false) {
      const width = Math.min(size.width, slide.width), height = Math.min(size.height, slide.height), gap = 16;
      const maxX = slide.width - width, maxY = slide.height - height;
      const covered = (x, y) => blocks.reduce((sum, b) => sum + Math.max(0, Math.min(x + width + gap, b.left + b.width) - Math.max(x - gap, b.left)) * Math.max(0, Math.min(y + height + gap, b.top + b.height) - Math.max(y - gap, b.top)), 0);
      const middle = near ? { x: Math.max(0, Math.min(maxX, near.x)), y: Math.max(0, Math.min(maxY, near.y)) } : { x: maxX / 2, y: maxY / 2 };
      if (headingEnd === null) headingEnd = blocks.length ? blocks[0].top + blocks[0].height : 0;
      const steps = (max) => { const low = inMargin ? Math.min(margin, max / 2) : 0, high = max - low, list = []; for (let at = low; at < high; at += 20) list.push(at); list.push(high); return list; };
      let best = null;
      steps(maxY).forEach(y => steps(maxX).forEach(x => {
        const spot = { x, y, covered: covered(x, y), outside: (x < margin || y < margin || x > maxX - margin || y > maxY - margin) ? 1 : 0, above: y < headingEnd ? 1 : 0, far: Math.hypot(x - middle.x, y - middle.y) };
        if (!best || (spot.covered - best.covered || spot.outside - best.outside || spot.above - best.above || spot.far - best.far) < 0) best = spot;
      }));
      return { x: Math.round(best.x), y: Math.round(best.y) };
    },
    /** Moves a new free element (on the slide or in its content box) to the spot of freeSpotFor: its measured size, away from the slide's visible blocks
        (and nearest this.placeNear, a drop point in slide pixels, when one is set). */
    placeFree(element) {
      if (!this.scene || !element.isConnected || !this.isFree(element) || !this.scene.contains(element)) return;
      const own = this.boxInStage(element), { slide, blocks, headingEnd } = this.freeObstacles(element);
      const nearOf = box => this.placeNear ? { x: this.placeNear.x - box.width / 2, y: this.placeNear.y - box.height / 2 } : null;   // (dropped: its middle at the drop point, when that is free)
      const inMargin = !this.placeNear && element.matches('.image-frame, .video-frame');   // (a pasted or inserted picture: inside the slide's margin; a dropped one goes where it was dropped)
      let size = { width: own.width, height: own.height }, spot = this.freeSpotFor(size, { width: slide.width, height: slide.height }, blocks, 40, headingEnd, nearOf(size), inMargin);
      const hits = (at, box) => blocks.some(b => at.x < b.left + b.width && at.x + box.width > b.left && at.y < b.top + b.height && at.y + box.height > b.top);
      if (element.matches('.text-box:not(.note-box)') && this.freeValue(element, '--h') > 0) {   // (a new text box that finds no free place: lower, down to two lines, before it lies over the slide's words)
        for (let height = size.height - 20; hits(spot, size) && height >= 80; height -= 20) {
          const lower = { width: size.width, height }, place = this.freeSpotFor(lower, { width: slide.width, height: slide.height }, blocks, 40, headingEnd, nearOf(lower));
          if (!hits(place, lower)) { size = lower; spot = place; element.style.setProperty('--h', Math.round(this.freeValue(element, '--h') * height / own.height) + 'px'); }
        }
      }
      element.style.setProperty('--x', Math.round(this.freeValue(element, '--x') + spot.x - (own.left - slide.left)) + 'px');   // (--x and --y count from its parent: move by the difference)
      element.style.setProperty('--y', Math.round(this.freeValue(element, '--y') + spot.y - (own.top - slide.top)) + 'px');
    },
    /** What a new free block must keep clear of: the slide's box, the boxes of its visible blocks (slide pixels, texts line by line;
        not `element` or what holds it) and where its heading ends (null: none). `wholeRows`: each text line spans its block's width (a gallery is a row of its own, never beside a list's short lines). */
    freeObstacles(element, wholeRows = false) {
      const slide = this.boxInStage(this.scene);
      const blocks = Array.from(this.scene.querySelectorAll(':scope > .content > *, :scope > .is-free, :scope > .content > .is-free'))
        .filter(block => !(element && (block === element || block.contains(element) || element.contains(block))) && !block.matches('.speaker-notes, style, script, template') && block.getClientRects().length && !block.closest('[data-editor-hidden]'))
        .flatMap(block => {
          if (block.matches('h1, h2')) return [this.boxInStage(block)];
          const ink = this.inkBoxesOf(block), own = wholeRows && !this.isFree(block) ? this.boxInStage(block) : null;
          return own ? ink.map(box => ({ left: own.left, top: box.top, width: own.width, height: box.height })) : ink;
        })   // (the heading's whole row: a box beside a short title looks as if it lies on it)
        .filter(box => box.width > 1 && box.height > 1).map(box => ({ left: box.left - slide.left, top: box.top - slide.top, width: box.width, height: box.height }));
      const heading = this.scene.querySelector(':scope > .content h1, :scope > .content h2'), headingBox = heading && heading.getClientRects().length ? this.boxInStage(heading) : null;
      const headingEnd = headingBox ? headingBox.top + headingBox.height - slide.top : null;   // (beside a short heading is no place for it: below the heading, as the kicker above it is no heading)
      return { slide, blocks, headingEnd };
    },
    /** A tidy gallery of `count` pictures (2 or more) dropped together: 2 or 3 in a row, 4 as two by two, 5, 6 and 9 in rows of three, 7, 8 and 10 to 12
        in rows of four, more in rows of up to six (a short last row centred), cells of 4:3 with a gap, as big as the empty part of the slide allows (`spotFor`: freeSpotFor; `at`: the drop point, slide
        pixels, or null). Returns { cellWidth, cellHeight, cells: [{ x, y }] } in slide pixels, and crowded (true: no grid found room off the words, so it lies over them). */
    galleryPlan(count, slide, blocks, headingEnd, at, spotFor) {
      const columns = count <= 3 ? count : count === 4 ? 2 : count <= 6 || count === 9 ? 3 : Math.min(6, Math.ceil(Math.sqrt(count * 4 / 3))), rows = Math.ceil(count / columns), gap = 24;
      const sizeOf = width => { const cellWidth = Math.floor((width - gap * (columns - 1)) / columns), cellHeight = Math.round(cellWidth * 3 / 4); return { cellWidth, cellHeight, width: cellWidth * columns + gap * (columns - 1), height: cellHeight * rows + gap * (rows - 1) }; };
      const hits = (spot, size) => blocks.some(b => spot.x < b.left + b.width && spot.x + size.width > b.left && spot.y < b.top + b.height && spot.y + size.height > b.top);
      const placeOf = size => spotFor(size, slide, blocks, 40, headingEnd, at ? { x: at.x - size.width / 2, y: at.y - size.height / 2 } : null, true);   // (inside the margin, never flush at the edge)
      let chosen = null;
      for (let width = slide.width - 160; width >= slide.width * 0.3 && !chosen; width *= 0.9) {   // (the biggest grid that lies on no words; else the smallest, in the emptiest part)
        const size = sizeOf(width);
        if (size.height > slide.height - 80) continue;
        const spot = placeOf(size);
        if (!hits(spot, size)) chosen = { size, spot };
      }
      const crowded = !chosen;
      if (!chosen) { const size = sizeOf(slide.width * 0.3); chosen = { size, spot: placeOf(size) }; }
      const { size, spot } = chosen;
      const cells = Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / columns), column = index % columns, inRow = Math.min(columns, count - row * columns);
        const shift = (columns - inRow) * (size.cellWidth + gap) / 2;   // (a short last row in the middle)
        return { x: Math.round(spot.x + shift + column * (size.cellWidth + gap)), y: Math.round(spot.y + row * (size.cellHeight + gap)) };
      });
      return { cellWidth: size.cellWidth, cellHeight: size.cellHeight, cells, crowded };
    },
    /** The boxes (stage pixels) a block really covers: a text line by line (a short title leaves room beside it); a picture, a placeholder, a card, a table, a drawing, a free block
        and any part that paints a box of its own (a background, a shadow or a frame: paintsBox, round 253) whole. */
    inkBoxesOf(block) {
      const whole = INK_WHOLE_BOXES, own = getComputedStyle(block);
      if (this.isFree(block) || !block.textContent.trim() || block.matches(whole) || paintsBox(own)) return [this.boxInStage(block)];
      if (parseFloat(own.fontSize) >= 96) return [this.boxInStage(block)];   // (display-size text such as a chapter's big "01": its glyphs reach past its text lines, so its whole box)
      const solid = new Set(Array.from(block.querySelectorAll('*')).filter(element => element.matches(whole) || (element.offsetWidth >= 24 && element.offsetHeight >= 24 && paintsBox(getComputedStyle(element)))));
      const inSolid = element => { for (let parent = element.parentElement; parent && parent !== block; parent = parent.parentElement) if (solid.has(parent)) return true; return false; };
      const inBox = node => !!node.parentElement && (solid.has(node.parentElement) || inSolid(node.parentElement));
      const boxes = Array.from(solid).filter(element => !inSolid(element) && element.getClientRects().length).map(element => this.boxInStage(element));   // (the outermost ones: an empty "Your image here" or a card is in the way as a whole)
      const range = document.createRange(), rects = [], walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);   // (the text's own lines: a list's boxes span the whole width, its words do not)
      for (let node = walker.nextNode(); node && rects.length < 400; node = walker.nextNode()) { if (!node.textContent.trim() || inBox(node)) continue; range.selectNodeContents(node); rects.push(...Array.from(range.getClientRects()).filter(box => box.width > 0 && box.height > 0)); }
      const stageBox = this.stageElement.getBoundingClientRect();
      const lines = rects.slice(0, 400).map(box => ({ left: (box.left - stageBox.left) / this.scale, top: (box.top - stageBox.top) / this.scale, width: box.width / this.scale, height: box.height / this.scale }));
      return lines.length || boxes.length ? lines.concat(boxes) : [this.boxInStage(block)];
    },
    /** True when the layout gives the element less height than it needs at its width (measured once out of the flow). */
    squeezed(element) {
      const style = element.getAttribute('style'), width = element.offsetWidth, height = element.offsetHeight;
      element.style.position = 'absolute';
      element.style.width = width + 'px';
      const own = element.offsetHeight;
      if (style === null) element.removeAttribute('style'); else element.setAttribute('style', style);
      return height < own * 0.9 - 2;
    },
    /** A new block the layout squeezed to a thin strip (a chart or a table on a full slide), or pushed off the slide's bottom edge (a heading or text on a full slide, round 253): it goes to a slide of its own, with Keep on this slide. */
    offerRoom(block, note, quiet) {   // (`note`: words said first, such as what Show as chart left out; `quiet`: its numbers do not open)
      if (!block || !block.isConnected || !this.scene || !this.scene.contains(block) || this.isFree(block) || !block.closest('.content > *')) return;
      if (block.matches('.image-frame, .image-placeholder') || block.querySelector('.image-placeholder')) return;   // (an empty picture is small until its file is chosen: no room question, and it is never moved away by itself)
      const box = block.getBoundingClientRect(), sceneBox = this.scene.getBoundingClientRect(), high = box.height, slide = sceneBox.height;
      const off = box.bottom > sceneBox.bottom + 1;   // (the new block itself lies below the slide's edge: the slide had no room for it)
      if (!off && this.contentOverflows()) return;   // (something else runs off: the status bar's warning says so)
      const needsHeight = block.matches('figure, table, .chart, [class*="fx-"], .image-frame') || !!block.querySelector('figure, table, .chart, .image-frame');
      if (!off && !((needsHeight && high < slide * 0.2) || this.squeezed(block))) return;
      const path = this.pathOf(block), name = this.scene.dataset.name;
      const move = () => { const found = this.scene && this.scene.dataset.name === name && this.elementAtPath(path); if (found) editorTools.moveToNewSlide(found, quiet); };
      const inserted = editor.history[editor.history.length - 1];
      move();   // (a slide with little room left: the block goes to a slide of its own at once)
      if (!editor.selected || editor.selected.dataset.name === name || !inserted || editor.history[editor.history.length - 2] !== inserted) return;
      const placed = editor.takeStepBack();   // (round 254: the insert and the move are ONE undo step, named as the insert: one Ctrl+Z takes the block away, never leaves it unseen below the slide's edge)
      showToast((note ? note + ' ' : '') + ui('cmd.squeezedMoved'), null, { label: ui('cmd.squeezedKeep'), run: () => { if (editor.history[editor.history.length - 1] === inserted && !editor.future.length) this.keepBlockHere(placed, name, path); } });   // (only while that step is still the last one: a later edit stays)
    },
    /** Keep on this slide (round 254): the slide as it was right after the insert (`placed`, a snapshot), the block at `path` on slide `name` selected, and a message that offers Shrink to fit. */
    keepBlockHere(placed, name, path) {
      editor.restore(placed);   // (no new undo step: the insert's step stays the last one, Ctrl+Z still takes the block away)
      if (!editor.selected || editor.selected.dataset.name !== name) return;
      const block = this.elementAtPath(path);
      if (!block) return;
      this.selectElement(block);
      block.scrollIntoView({ block: 'nearest' });
      const off = this.contentOverflows();
      showToast(ui(off ? 'cmd.squeezedKeptOff' : 'cmd.squeezedKept'), null, off && editorTools.fitBlockOf(block) ? { label: ui('editor.shrinkToFit'), run: () => runSafely('shrink to fit', () => { if (this.selected !== block && block.isConnected) this.selectElement(block); editorTools.shrinkToFit(); }) } : undefined);
    },
    /** A freely placed picture: at most half the slide's height (a tall photo gets narrower), fully on the slide (`place`: moved to the
        empty part by placeFree); over the slide's text, a message says how to get it out of the way. */
    liftFreePicture(frame, place) {
      const slide = this.boxInStage(this.scene);
      let box = this.boxInStage(frame);
      if (box.height > slide.height / 2) { frame.style.setProperty('--w', Math.round(this.freeValue(frame, '--w') * slide.height / 2 / box.height) + 'px'); box = this.boxInStage(frame); }
      const over = box.top + box.height - (slide.top + slide.height) + 40, right = box.left + box.width - (slide.left + slide.width);
      if (over > 0) frame.style.setProperty('--y', Math.max(0, Math.round(this.freeValue(frame, '--y') - over)) + 'px');
      if (right > 0) frame.style.setProperty('--x', Math.max(0, Math.round(this.freeValue(frame, '--x') - right)) + 'px');   // (fully on the slide, sideways too)
      if (place) this.placeFree(frame);   // (just taken out of the layout: the empty part of the slide)
      if (this.coversText(frame)) showToast(ui(editorForm.on ? 'editor.coversTextForm' : 'editor.freeCoversText'));
    },
    /** True when the element lies over one of the slide's content blocks. */
    coversText(element) {
      const box = this.boxInStage(element), content = this.scene && this.scene.querySelector(':scope > .content');
      const meets = r => r.left < box.left + box.width && r.left + r.width > box.left && r.top < box.top + box.height && r.top + r.height > box.top;
      return !!content && Array.from(content.children).some(block => block !== element && !block.contains(element) && !block.matches('.speaker-notes, style, script, template') && block.getClientRects().length && (block.matches('h1, h2') ? [this.boxInStage(block)] : this.inkBoxesOf(block)).some(meets));   // (what placeFree avoids: a text's lines, a heading's row)
    },
    /** The first block of the slide's content that runs off its bottom edge (null: it fits). */
    contentOverflows() {
      const content = this.scene && this.scene.querySelector(':scope > .content');
      if (!content) return false;
      const blocks = Array.from(content.children).filter(child => child.getClientRects().length && !child.matches('.speaker-notes'));
      return blocks.find(child => child.getBoundingClientRect().bottom > this.scene.getBoundingClientRect().bottom + 1) || null;   // (1 px of rounding allowed)
    },
    /** Example text on the canvas (a layout's "Topic", Insert's "Point 3"): a dotted line under it and a tooltip, until
        you type over it (cleanCopy takes both away again: they never reach the file). */
    markSampleTexts(scene) {
      scene.querySelectorAll('*').forEach(element => {
        if (element.children.length || element.closest('.speaker-notes, svg, script, style, .editor-overlay, .fx-code-body')) return;   // (code lines carry no example mark)
        if (!editorTools.isSampleElement(element)) return;
        const host = element.closest('[contenteditable="true"]'), mark = host && host !== element && host.matches('h1, h2, h3, h4, h5, h6') ? host : element;   // (a heading of formatted words is one text: the heading carries the mark, so a click selects it whole)
        mark.classList.add('is-sample-text');
        mark.setAttribute('data-editor-sample', ui('editor.sampleTextTooltip'));
      });
    },
    /** Paste and Enter in a literal field keep their lines, bypassing the editor's prose and list handling. */
    literalKeys(field) {
      const insert = (event, text) => {
        event.preventDefault();
        event.stopPropagation();
        if (!field.isContentEditable || editorLayers.refuses([field])) return;
        const selection = window.getSelection();
        if (!selection.rangeCount || !field.contains(selection.anchorNode) || !field.contains(selection.focusNode)) return;
        const range = selection.getRangeAt(0), node = document.createTextNode(text);
        range.deleteContents();
        range.insertNode(node);
        selection.collapse(node, text.length);
        field.dispatchEvent(new Event('input', { bubbles: true }));
      };
      field.onpaste = event => insert(event, event.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n'));
      field.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing && !event.ctrlKey && !event.metaKey) insert(event, '\n'); };
    },
    /** Keep one plain text node on the slide and undo a refused input before it can be written back. */
    literalInput(field, block) {
      const words = field.children.length ? field.innerText : field.textContent;
      if (!editorLanguages.acceptXmp(words)) {
        field.textContent = block.getAttribute('data-editor-xmp') ?? block.textContent;
        return false;
      }
      if (field.children.length) field.textContent = words;
      if (field !== block) block.textContent = words;
      block.setAttribute('data-editor-xmp', words);
      return true;
    },
    /** Makes every text of the drawn slide editable in place (not charts, effects drawn at run time or code). */
    makeTextsEditable(scene) {
      const editable = element => { element.setAttribute('contenteditable', 'true'); element.setAttribute('spellcheck', 'true'); };
      scene.querySelectorAll('*').forEach(element => {
        // (a slide's own CSS is no text; a chart is drawn from its rows, but its caption is a text)
        if (element.closest('svg, style, script, noembed, noframes, noscript, plaintext, iframe, .speaker-notes, [hidden], [data-no-edit], .image-placeholder, .chart, .count-up, [data-edit-attr], .break-timer time, .qr-code') && !element.matches('.chart > figcaption')) return;
        if (element.parentElement && element.parentElement.closest('[contenteditable="true"]')) return;   // already inside an editable text
        if (element.localName === 'xmp') {
          editable(element);
          element.setAttribute('data-editor-xmp', element.textContent);
          this.literalKeys(element);
          element.oninput = event => {
            event.stopPropagation();   // (no automatic typography or number formatting in literal text)
            if (this.literalInput(element, element)) this.noteTyping(element);
          };
          return;
        }
        const textNodes = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        const onlyInline = Array.from(element.children).every(child => INLINE_TAGS.has(child.tagName) && !child.matches('.count-up, [data-edit-attr], [data-no-edit]'));
        // an emptied text stays editable: one marked as emptied (data-empty-text: by typing, or by Check my slides), a table's
        // cell, or an empty heading, paragraph, point or caption; it shows "Type here" on the canvas
        const emptied = !textNodes.length && (element.matches('[data-empty-text], table.data-table :is(td, th), p, h1, h2, h3, h4, h5, h6, li, figcaption, blockquote')) && Array.from(element.children).every(child => child.tagName === 'BR');
        if (emptied) element.setAttribute('data-editor-empty', ui('editor.typeHere'));
        // all of its text in one formatting tag (bold, underlined, …): the text itself is typed in, so its handles and Plain stay
        const formattedWhole = !textNodes.length && !INLINE_TAGS.has(element.tagName) && element.children.length === 1 && element.children[0].matches('b, strong, i, em, u, s, sup, sub, mark') && !element.children[0].hasAttribute('class') && element.textContent.trim() !== '';
        // a heading made of formatted words only ("<span>Thank</span> <span class=highlight>you</span>"): one text, so typing over it replaces it all
        const wordsWhole = !textNodes.length && onlyInline && element.children.length > 1 && element.matches('h1, h2, h3, h4, h5, h6') && element.textContent.trim() !== '' && !element.querySelector('[contenteditable], [data-tr-orig], img, svg, i:empty');
        if ((textNodes.length && onlyInline) || emptied || (formattedWhole && onlyInline) || wordsWhole) {
          editable(element);
          element.querySelectorAll('.count-up').forEach(number => number.setAttribute('contenteditable', 'false'));   // (a counted number deeper in, e.g. in <b>: its value is set under Number)
          return;
        }
        // text next to a number or another special part (e.g. "92.2" + "%"): each loose piece of text gets its
        // own editable span on the canvas only (cleanCopy takes the spans away again)
        textNodes.forEach(node => {
          const wrap = document.createElement('span');
          wrap.setAttribute('data-editor-wrap', '');
          node.replaceWith(wrap);
          wrap.appendChild(node);
          editable(wrap);
        });
      });
    },

