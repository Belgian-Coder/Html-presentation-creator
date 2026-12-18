//@ Section 19: editorTools methods for select all, the group box and several elements (align, spread, move), second half of 19-tools-clipboard.
//@ inside: const editorTools = { ... } (from 19-tools-paste)
//@ uses: editor, editorCanvas, showToast, CONFIG, editorLayers, stage, escapeHtml, clamp, assetRefsOf, hasOwn, announce, ui (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 01-config, 20-editor-extras, 02-state, 03-helpers, 15-images, 04-texts)
//@ where: editor-only
    /** Select all: every element placed freely on the slide (a group counts as one; locked and hidden ones are left out).
        like: only those of its kind (the same shape, or the same sort of element). */
    selectAll(like) {
      const scene = editorCanvas.scene;
      if (!scene) return;
      if (!like && editorCanvas.isTypableNumber(editorCanvas.selected)) { editorCanvas.editNumberInPlace(editorCanvas.selected); return; }   // (round 301: Ctrl+A on a selected number: its digits, ready to type over)
      const kindOf = item => (item.matches('.shape') ? 'shape:' + item.getAttribute('data-shape') : item.hasAttribute('data-group') ? 'group' : item.matches('.label-box') ? 'label' : item.matches('.note-box') ? 'note' : item.tagName + '.' + (item.classList[0] || ''));
      let items = Array.from(scene.querySelectorAll('.is-free')).filter(item => !item.parentElement.closest('.is-free') && !editorLayers.isLocked(item) && !item.closest('[data-editor-hidden]') && item.getClientRects().length);
      if (like && like.parentElement.closest('.is-free')) { showToast(ui('editor.selectLikeInGroup')); return; }   // (inside a group: the group is what is selected with the others)
      if (like) items = items.filter(item => kindOf(item) === kindOf(like));
      if (!items.length) { showToast(ui('editor.selectAllNone')); return; }
      editorCanvas.finishTyping();
      if (items.length === 1) { this.group = []; editorCanvas.selectElement(items[0]); if (like) showToast(ui('editor.selectLikeOnly')); return; }
      this.group = items;
      editorCanvas.selectElement(like && items.includes(like) ? like : items[0]);
      const active = document.activeElement;   // the keyboard leaves a text it was in: Delete and the arrows work on all of them
      if (active && active.isContentEditable && scene.contains(active)) active.blur();
      editor.panelTab = 'element';
      editor.renderPanel();
      this.drawGroup();
      showToast(ui('editor.selectAllDone', { count: items.length }));
    },
    /** The box drawn on the slide (slide px): the outermost elements that lie wholly inside it are selected (a card,
        not its texts; a group, not its members; locked and hidden ones are left out). add: on top of the selection. */
    selectInBox(box, add) {
      const scene = editorCanvas.scene;
      if (!scene) return;
      const inside = item => { const b = editorCanvas.boxInStage(item); return b.width > 0 && b.left >= box.left - 1 && b.top >= box.top - 1 && b.left + b.width <= box.left + box.width + 1 && b.top + b.height <= box.top + box.height + 1; };
      const found = editorLayers.layerElements().filter(item => !item.matches('.content, .slide-footer, .logo, [data-editor-wrap]') && !item.closest('[data-editor-hidden]') &&
        !editorLayers.isLocked(item) && !(item.parentElement && item.parentElement.closest('[data-group]')) && inside(item));
      let items = found.filter(item => !found.some(other => other !== item && other.contains(item)));
      if (add) items = Array.from(new Set((this.group.length ? this.group : editorCanvas.selected && editorCanvas.selected !== scene.querySelector('.content') ? [editorCanvas.selected] : []).concat(items)));
      items = items.filter(item => scene.contains(item) && !items.some(other => other !== item && other.contains(item)));
      if (!items.length) return;
      editorCanvas.finishTyping();
      if (items.length === 1) { this.group = []; editorCanvas.selectElement(items[0]); return; }
      this.group = items;
      editorCanvas.selectElement(items[0]);
      const active = document.activeElement;
      if (active && active.isContentEditable && scene.contains(active)) active.blur();
      editor.panelTab = 'element';
      editor.renderPanel();
      this.drawGroup();
      showToast(ui('editor.selectAllDone', { count: items.length }));
    },
    /** A dashed outline around every element of the group (drawn with the selection). */
    drawGroup() {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      overlay.querySelectorAll('.editor-group-box').forEach(box => box.remove());
      this.group = this.group.filter(item => editorCanvas.scene && editorCanvas.scene.contains(item));
      this.keyPicks = this.keyPicks.filter(item => editorCanvas.scene && editorCanvas.scene.contains(item));
      const marked = this.group.length >= 2 ? this.group : this.keyPicks;   // (round 302: the ones kept with Ctrl+Space stay marked while Tab moves on)
      if (marked.length < 1 || (marked === this.group && marked.length < 2)) { editorCommands.placeBar(); return; }
      marked.forEach(item => {
        const box = editorCanvas.boxInStage(item);
        const outline = document.createElement('div');
        outline.className = 'editor-group-box';
        Object.assign(outline.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
        overlay.appendChild(outline);
      });
      editorCommands.placeBar();   // several selected: no selection bar (section 20c)
    },
    /** The Group section of the Element tab for a Shift+click group: align, spread, same size, group and stagger. */
    groupSectionHtml() {
      if (this.group.length < 2) return '';
      const button = (action, label) => '<button data-action="' + action + '" data-ui="' + label + '"></button>';
      const free = this.group.filter(item => editorCanvas.isFree(item)).length;
      const alignReason = this.alignReason(), gated = (action, label) => button(action, label).replace('<button ', alignReason ? '<button disabled title="' + escapeHtml(alignReason) + '" ' : '<button ');   // (lining up needs two freely placed elements: greyed with its reason)
      return '<h4>' + escapeHtml(ui('editor.groupTitle', { count: this.group.length })) + '</h4>' +
        (free < this.group.length ? '<p class="editor-note">' + escapeHtml(ui('editor.groupNeedsFree', { count: this.group.length - free })) + '</p><div class="editor-buttons">' + button('free-all', 'editor.menuFreeAll') + '</div>' : '') +
        '<div class="editor-buttons">' + gated('align-left', 'editor.alignLefts') + gated('align-centre', 'editor.alignCentres') + gated('align-right', 'editor.alignRights') + '</div>' +
        '<div class="editor-buttons">' + gated('align-top', 'editor.alignTops') + gated('align-middle', 'editor.alignMiddles') + gated('align-bottom', 'editor.alignBottoms') + '</div>' +
        '<div class="editor-buttons">' + gated('same-width', 'editor.matchWidth') + gated('same-height', 'editor.matchHeight') + '</div>' +
        '<div class="editor-buttons editor-stagger">' + gated('arrange-row', 'editor.arrangeRow') + gated('arrange-column', 'editor.arrangeColumn') +
        '<input type="number" min="0" max="400" step="4" data-tool-field="arrangeGap" value="' + (this.arrangeGap ?? CONFIG.editor.gridGapPx) + '" title="' + escapeHtml(ui('editor.arrangeGapTooltip')) + '" aria-label="' + escapeHtml(ui('editor.arrangeGapTooltip')) + '"></div>' +
        '<div class="editor-buttons">' + gated('arrange-grid', 'editor.arrangeGrid') + (this.group.length === 2 ? gated('swap-places', 'editor.swapPlaces') + button('connect-arrow', 'editor.connectArrow') : '') + '</div>' +
        (this.group.length === 2 && this.group.some(item => item.matches('.shape')) ? '<div class="editor-buttons">' + button('follow-shape', 'editor.followShape') + '</div>' : '') +
        '<div class="editor-buttons">' + gated('spread-across', 'editor.spreadAcross') + gated('spread-down', 'editor.spreadDown') + button('group-delete', 'editor.groupDelete') +
        '<button data-action="group-clear" data-ui="editor.groupClear"></button></div>' +
        '<p class="editor-note" data-ui="editor.groupAppearNote"></p>' +
        '<div class="editor-buttons">' + button('group-appear-sequence', 'editor.groupAppearSequence') + button('group-appear-clicks', 'editor.groupAppearClicks') + button('group-appear-together', 'editor.groupAppearTogether') + '</div>' +
        '<p class="editor-note" data-ui="editor.staggerNote"></p><div class="editor-buttons editor-stagger">' +
        '<input type="number" min="0" max="5000" step="10" data-tool-field="staggerStep" value="' + (this.staggerStep ?? CONFIG.editor.staggerMs) + '" title="' + escapeHtml(ui('editor.staggerStepTooltip')) + '" aria-label="' + escapeHtml(ui('editor.staggerStepTooltip')) + '">' +
        button('stagger-forward', 'editor.staggerForward') + button('stagger-reverse', 'editor.staggerReverse') + button('stagger-middle', 'editor.staggerMiddle') + button('stagger-random', 'editor.staggerRandom') + '</div>' +
        '<div class="editor-buttons">' + button('group-make', 'editor.groupMake') + '</div>';
    },
    /** The freely placed elements of the group with their boxes (stage pixels). */
    freeMembers() {
      return this.frames().filter(item => editorCanvas.isFree(item) && !editorLayers.isLocked(item)).map(item => ({ item, box: editorCanvas.boxInStage(item) }));   // a locked one stays
    },
    /** The group's members as the blocks they stand for (a clicked picture is its frame), each once. */
    frames() { return Array.from(new Set(this.group.map(item => editorCanvas.frameOf(item)))); },
    /** Moves a free element by dx / dy stage pixels (its --x / --y count from its parent: the same scale). */
    shift(item, dx, dy) {
      item.style.setProperty('--x', Math.round(editorCanvas.freeValue(item, '--x') + dx) + 'px');
      item.style.setProperty('--y', Math.round(editorCanvas.freeValue(item, '--y') + dy) + 'px');
    },
    /** Lines up the group's members on edge `edge` (one element alone: on the slide). */
    alignGroup(edge) {
      if (this.group.length < 2) { this.alignOnSlide(edge); return; }
      if (this.refusesInTurnedGroup()) return;
      const members = this.freeMembers();
      if (members.length < 2) { showToast(ui('editor.groupNeedsFree', { count: this.group.length - members.length })); return; }
      const left = Math.min(...members.map(m => m.box.left)), right = Math.max(...members.map(m => m.box.left + m.box.width));
      const top = Math.min(...members.map(m => m.box.top)), bottom = Math.max(...members.map(m => m.box.top + m.box.height));
      const moves = members.map(({ item, box }) => ({ item,
        dx: { left: left - box.left, centre: (left + right) / 2 - (box.left + box.width / 2), right: right - (box.left + box.width) }[edge] || 0,
        dy: { top: top - box.top, middle: (top + bottom) / 2 - (box.top + box.height / 2), bottom: bottom - (box.top + box.height) }[edge] || 0 }));
      if (moves.every(move => Math.round(move.dx) === 0 && Math.round(move.dy) === 0)) return;   // (already lined up: no empty undo step)
      editorCanvas.change(() => moves.forEach(({ item, dx, dy }) => this.shift(item, dx, dy)));
    },
    /** One element placed freely: lined up on the slide (left, right, top, bottom: at the slide's margin; centre, middle: its middle). */
    alignOnSlide(edge) {
      const item = editorCanvas.selected;
      if (!item || !editorCanvas.isFree(item)) { showToast(ui('editor.alignNeedsFree')); return; }
      if (editorLayers.refuses([item])) return;
      for (let parent = item.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) { showToast(ui('editor.alignTurnedGroup')); return; }   // (its places count in the turned group's frame)
      const box = editorCanvas.boxInStage(item), pad = getComputedStyle(editorCanvas.scene);
      const width = CONFIG.stage.width, height = CONFIG.stage.height;
      const dx = { left: parseFloat(pad.paddingLeft) - box.left, centre: width / 2 - (box.left + box.width / 2), right: width - parseFloat(pad.paddingRight) - (box.left + box.width) }[edge] || 0;
      const dy = { top: parseFloat(pad.paddingTop) - box.top, middle: height / 2 - (box.top + box.height / 2), bottom: height - parseFloat(pad.paddingBottom) - (box.top + box.height) }[edge] || 0;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      editorCanvas.change(() => this.shift(item, dx, dy));
    },
    /** Fill: the element's whole box (border included) over the whole slide or one half of it, edge to edge (a picture is
        cropped to it: its frame covers). Its turn stays; inside a turned group it is refused, as Align on the slide. */
    fillArea(area) {
      const item = editorCanvas.selected;
      if (!item || !editorCanvas.isFree(item)) { showToast(ui('editor.alignNeedsFree')); return; }
      if (item.hasAttribute('data-group')) { showToast(ui('editor.fillNoGroup')); return; }   // (its elements would not follow its box)
      if (editorLayers.refuses([item])) return;
      for (let parent = item.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) { showToast(ui('editor.alignTurnedGroup')); return; }
      const W = CONFIG.stage.width, H = CONFIG.stage.height;
      const target = { slide: [0, 0, W, H], left: [0, 0, W / 2, H], right: [W / 2, 0, W / 2, H], top: [0, 0, W, H / 2], bottom: [0, H / 2, W, H / 2] }[area];
      if (!target) return;
      const [left, top, width, height] = target;
      editorCanvas.change(() => {
        const rotation = item.style.rotate;
        item.style.rotate = '';   // its own box, not the box around its turned shape
        if (getComputedStyle(item).maxWidth !== 'none') item.style.maxWidth = 'none';   // (a text that keeps its lines short would stop before the edge)
        const media = item.matches('img, video') ? item : item.querySelector(':scope > img, :scope > video');
        if (media && !media.style.objectFit && !(media.matches('img') && this.imageZoomOf(media))) media.style.objectFit = 'cover';   // a picture is cropped to the area, not squashed
        const style = getComputedStyle(item);
        const extraW = item.offsetWidth - (parseFloat(style.width) || item.offsetWidth), extraH = item.offsetHeight - (parseFloat(style.height) || item.offsetHeight);   // padding and border
        item.style.setProperty('--w', Math.round(width - extraW) + 'px');
        item.style.setProperty('--h', Math.round(height - extraH) + 'px');
        const origin = editorCanvas.freeOrigin(item);
        item.style.setProperty('--x', Math.round(left - origin.left) + 'px');
        item.style.setProperty('--y', Math.round(top - origin.top) + 'px');
        const box = editorCanvas.boxInStage(item);   // put right once (a parent with a border or padding)
        if (Math.abs(box.left - left) >= .5) item.style.setProperty('--x', Math.round(editorCanvas.freeValue(item, '--x') + left - box.left) + 'px');
        if (Math.abs(box.top - top) >= .5) item.style.setProperty('--y', Math.round(editorCanvas.freeValue(item, '--y') + top - box.top) + 'px');
        this.refit(item);   // (Keep fitting: its text fills the area)
        item.style.rotate = rotation;
      });
    },
    /** Same width / Same height: the others get the whole size (border included) of the element selected first, each around its
        own middle. A picture keeps its proportions (both sides scale); a group (its elements would not follow) is left out; a
        height only goes to what has a height of its own (shapes, images, videos: a text's height follows its words). */
    matchSize(side) {
      const first = editorCanvas.selected;
      if (!first || this.group.length < 2) return;
      const keepsRatio = item => item.matches('img, video, .image-frame, .video-frame, [data-keep-ratio]') || !!item.querySelector(':scope > img, :scope > video');
      const hasHeight = item => !!item.style.getPropertyValue('--h') || item.matches('.shape') || keepsRatio(item);
      const targets = this.freeMembers().map(member => member.item).filter(item => item !== first && !item.hasAttribute('data-group') && (side === 'width' || hasHeight(item)));
      if (!targets.length) { showToast(ui('editor.sameSizeNone')); return; }
      const wanted = side === 'width' ? first.offsetWidth : first.offsetHeight;
      editorCanvas.change(() => targets.forEach(item => {
        const style = getComputedStyle(item), outerW = item.offsetWidth, outerH = item.offsetHeight;
        const extraW = outerW - parseFloat(style.width), extraH = outerH - parseFloat(style.height);   // padding and border (--w / --h are the inside)
        let newW = outerW, newH = outerH;
        if (keepsRatio(item)) {   // both sides of the picture by the same factor (its border stays: a polaroid's wide edge too)
          const factor = Math.max(1, wanted - (side === 'width' ? extraW : extraH)) / Math.max(1, side === 'width' ? outerW - extraW : outerH - extraH);
          newW = (outerW - extraW) * factor + extraW; newH = (outerH - extraH) * factor + extraH;
          item.style.setProperty('--w', Math.max(1, Math.round(newW - extraW)) + 'px');
          if (item.style.getPropertyValue('--h')) item.style.setProperty('--h', Math.max(1, Math.round(newH - extraH)) + 'px');
          newW = item.offsetWidth; newH = item.offsetHeight;   // (as it is now laid out: around its middle exactly)
        } else if (side === 'width') { newW = wanted; item.style.setProperty('--w', Math.max(1, Math.round(newW - extraW)) + 'px'); }
        else { newH = wanted; item.style.setProperty('--h', Math.max(1, Math.round(newH - extraH)) + 'px'); }
        this.shift(item, (outerW - newW) / 2, (outerH - newH) / 2);   // around its middle
        this.refit(item);   // (Keep fitting: its text fills the new size)
      }));
    },
    /** Arrange in a grid: in reading order, in rows and columns (about square), each cell as big as the largest element,
        evenly apart (CONFIG.editor.gridGapPx), from the top left of the selection; each sits in the middle of its cell. */
    /** Repeat in a row: one freely placed element and copies of it, `count` in all, side by side (the gap of In a row),
        all of them selected afterwards (to move, stagger or style together). Refused when the row would leave the slide. */
    repeatInRow(count, axis = 'x') {   // axis 'y': one under the other (Repeat in a column)
      const element = editorCanvas.selected;
      if (!element || !editorCanvas.isFree(element) || !(count >= 2) || editorLayers.refuses([element])) return;
      for (let parent = element.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) { showToast(ui('editor.alignTurnedGroup')); return; }   // (its places count in that turned frame)
      const box = editorCanvas.boxInStage(element), gap = clamp(Number(this.arrangeGap ?? CONFIG.editor.gridGapPx), 0, 400);
      const across = axis !== 'y';
      if (across ? box.left + count * box.width + (count - 1) * gap > CONFIG.stage.width + 1 : box.top + count * box.height + (count - 1) * gap > CONFIG.stage.height + 1) { showToast(ui(across ? 'editor.repeatTooWide' : 'editor.repeatTooTall', { count })); return; }
      editor.nextLabel = ui('editor.repeatHistory', { count });
      editorCanvas.change(() => {
        const copies = [];
        let after = element;
        for (let index = 1; index < count; index++) {
          const copy = editorCanvas.freshCopy(element);
          editorCanvas.placeBlock(copy, after);
          if (across) this.shift(copy, index * (box.width + gap), 0); else this.shift(copy, 0, index * (box.height + gap));
          copies.push(copy);
          after = copy;
        }
        editorCanvas.selected = element;
        this.group = [element].concat(copies);
      }, { rerender: true });
      editor.nextLabel = null;
    },
    /** layout 'grid' (rows and columns), 'row' (side by side, each its own width) or 'column' (one under the other): this.arrangeGap apart. */
    arrangeGrid(layout = 'grid') {
      if (this.refusesInTurnedGroup()) return;
      const members = this.readingOrder(this.freeMembers().map(member => member.item)).map(item => ({ item, box: editorCanvas.boxInStage(item) }));
      const lockedCount = this.group.filter(item => editorLayers.isLocked(item)).length;
      if (members.length < 2) { showToast(lockedCount ? ui('editor.lockedLeftOut', { count: lockedCount }) : ui('editor.groupNeedsFree', { count: this.group.length - members.length })); return; }
      const gap = clamp(Number(this.arrangeGap ?? CONFIG.editor.gridGapPx), 0, 400);
      if (layout === 'row' || layout === 'column') {   // in reading order, from the first one's place; lined up on their middles
        const across = layout === 'row', W = CONFIG.stage.width, H = CONFIG.stage.height;
        const along = m => (across ? m.box.width : m.box.height), side = m => (across ? m.box.height : m.box.width);
        const total = members.reduce((sum, m) => sum + along(m), 0) + gap * (members.length - 1), widest = Math.max(...members.map(side));
        if (total > (across ? W : H)) { showToast(ui('editor.gridTooBig')); return; }
        let position = clamp(Math.min(...members.map(m => (across ? m.box.left : m.box.top))), 0, (across ? W : H) - total);
        const middle = clamp(Math.min(...members.map(m => (across ? m.box.top : m.box.left))) + widest / 2, widest / 2, (across ? H : W) - widest / 2);
        editorCanvas.change(() => members.forEach(m => {
          const x = across ? position : middle - m.box.width / 2, y = across ? middle - m.box.height / 2 : position;
          this.shift(m.item, x - m.box.left, y - m.box.top);
          position += along(m) + gap;
        }));
        if (lockedCount) showToast(ui('editor.lockedLeftOut', { count: lockedCount }));
        return;
      }
      const columns = Math.ceil(Math.sqrt(members.length)), rows = Math.ceil(members.length / columns);
      const cellWidth = Math.max(...members.map(m => m.box.width)), cellHeight = Math.max(...members.map(m => m.box.height));
      const gridWidth = columns * cellWidth + (columns - 1) * gap, gridHeight = rows * cellHeight + (rows - 1) * gap;
      if (gridWidth > CONFIG.stage.width || gridHeight > CONFIG.stage.height) { showToast(ui('editor.gridTooBig')); return; }
      // from the selection's top left, pulled back so the whole grid stays on the slide
      const left = clamp(Math.min(...members.map(m => m.box.left)), 0, CONFIG.stage.width - gridWidth), top = clamp(Math.min(...members.map(m => m.box.top)), 0, CONFIG.stage.height - gridHeight);
      editorCanvas.change(() => members.forEach(({ item, box }, index) => {
        const column = index % columns, row = Math.floor(index / columns);
        const x = left + column * (cellWidth + gap) + (cellWidth - box.width) / 2, y = top + row * (cellHeight + gap) + (cellHeight - box.height) / 2;
        this.shift(item, x - box.left, y - box.top);
      }));
      if (lockedCount) showToast(ui('editor.lockedLeftOut', { count: lockedCount }));
    },
    /** Places count in their parent's frame: in a turned group a move on the slide would go elsewhere. True (and a message) then. */
    refusesInTurnedGroup() {
      const turned = this.group.some(item => { for (let parent = item.parentElement; parent && parent !== editorCanvas.scene; parent = parent.parentElement) if (parseFloat(parent.style.rotate)) return true; return false; });
      if (turned) showToast(ui('editor.alignTurnedGroup'));
      return turned;
    },
    /** Swap places: two selected elements trade places (each keeps its own size; their middles swap). */
    /** → Connect with an arrow (two selected): a new arrow shape from the edge of the one selected first to the edge of the
        other, a little apart from both, turned to point at it. It stays connected: when either moves or changes size, it
        follows (updateConnectors; data-connect="a1 a2" on the arrow, data-anchor on the two). Dragging the arrow itself, or
        Follows the two elements off, makes it an ordinary arrow. */
    connectArrow() {
      if (this.group.length !== 2) return;
      const first = editorCanvas.selected && this.group.includes(editorCanvas.selected) ? editorCanvas.selected : this.group[0];
      const second = this.group.find(item => item !== first);
      const geometry = this.connectorGeometry(first, second);
      if (!geometry) { showToast(ui('editor.connectTooClose')); return; }
      editor.nextLabel = ui('editor.connectArrow');
      editorCanvas.change(() => {
        const template = document.createElement('template');
        template.innerHTML = this.freeBlockHtml('arrow');
        const arrow = template.content.firstElementChild;
        editorCanvas.placeBlock(arrow, null);
        const anchorOf = item => {   // a name of its own on the slide (kept in the file)
          if (!item.getAttribute('data-anchor')) {   // higher than any name in the file or on the canvas, also those arrows still point to (never reused)
            const names = [editor.model, editorCanvas.scene].flatMap(root => Array.from(root.querySelectorAll('[data-anchor], [data-connect]')))
              .flatMap(node => [node.getAttribute('data-anchor'), ...String(node.getAttribute('data-connect') || '').split(/\s+/)]);
            const used = names.map(name => parseInt(String(name || '').slice(1), 10) || 0);
            item.setAttribute('data-anchor', 'a' + (Math.max(0, ...used) + 1));
          }
          return item.getAttribute('data-anchor');
        };
        arrow.setAttribute('data-connect', anchorOf(first) + ' ' + anchorOf(second));
        this.applyConnector(arrow, geometry);
        editorCanvas.selected = arrow;
        this.group = [];
      }, { rerender: true });
      editor.nextLabel = null;
    },
    /** Where the arrow from `first` to `second` goes: from edge to edge (a turned element: its own turned edge), or null when too close. */
    connectorGeometry(first, second) {
      const upright = item => { const turn = item.style.rotate; item.style.rotate = ''; const box = editorCanvas.boxInStage(item); item.style.rotate = turn; return Object.assign(box, { turn: (parseFloat(turn) || 0) * Math.PI / 180 }); };
      const boxA = upright(first), boxB = upright(second);
      const a = { x: boxA.left + boxA.width / 2, y: boxA.top + boxA.height / 2 }, b = { x: boxB.left + boxB.width / 2, y: boxB.top + boxB.height / 2 };
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      if (distance < 1) return null;
      const ux = (b.x - a.x) / distance, uy = (b.y - a.y) / distance;
      const reach = box => {   // from its middle to its edge, that way (in the element's own, turned directions)
        const lx = ux * Math.cos(box.turn) + uy * Math.sin(box.turn), ly = -ux * Math.sin(box.turn) + uy * Math.cos(box.turn);
        return Math.min(Math.abs(lx) > 1e-9 ? box.width / 2 / Math.abs(lx) : Infinity, Math.abs(ly) > 1e-9 ? box.height / 2 / Math.abs(ly) : Infinity);
      };
      const gap = CONFIG.editor.connectGapPx;
      const start = { x: a.x + ux * (reach(boxA) + gap), y: a.y + uy * (reach(boxA) + gap) };
      const end = { x: b.x - ux * (reach(boxB) + gap), y: b.y - uy * (reach(boxB) + gap) };
      const length = (end.x - start.x) * ux + (end.y - start.y) * uy;
      if (length < CONFIG.editor.connectMinPx) return null;
      return { length: Math.round(length), middle: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }, angle: Math.round(Math.atan2(uy, ux) * 180 / Math.PI * 10) / 10 };
    },
    /** Places and sizes `arrow` along a connector's geometry (from one element to another). */
    applyConnector(arrow, geometry) {
      const height = 40, w = geometry.length, head = CONFIG.editor.connectHeadPx;
      arrow.style.setProperty('--x', Math.round(geometry.middle.x - w / 2) + 'px');
      arrow.style.setProperty('--y', Math.round(geometry.middle.y - height / 2) + 'px');
      arrow.style.setProperty('--w', w + 'px');
      arrow.style.setProperty('--h', height + 'px');
      if (geometry.angle) arrow.style.rotate = geometry.angle + 'deg'; else arrow.style.removeProperty('rotate');
      // its drawing in real pixels: a head of the usual size however long it is (not stretched with the box)
      const svg = arrow.querySelector(':scope > svg');
      if (!svg) return;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + height);
      svg.innerHTML = SHAPES.arrow.replace('x1="0" y1="50" x2="92" y2="50"', 'x1="0" y1="' + height / 2 + '" x2="' + (w - 3) + '" y2="' + height / 2 + '"')
        .replace('M80 36 L100 50 L80 64', 'M' + (w - head) + ' ' + (height / 2 - head * .7) + ' L' + w + ' ' + height / 2 + ' L' + (w - head) + ' ' + (height / 2 + head * .7));
    },
    /** Every connected arrow on the canvas follows its two elements (called before each write to the file). One of them
        gone, hidden or too close: it stays as it is. */
    updateConnectors(scene) {
      if (!scene || this.playStep >= 0) return;
      scene.querySelectorAll(':scope > .shape[data-shape="arrow"][data-connect]').forEach(arrow => {
        const [from, to] = String(arrow.getAttribute('data-connect')).split(/\s+/).map(name => scene.querySelector('[data-anchor="' + CSS.escape(name || '') + '"]'));
        if (!from || !to || !from.getClientRects().length || !to.getClientRects().length) return;
        const geometry = this.connectorGeometry(from, to);
        if (!geometry) return;
        this.applyConnector(arrow, geometry);
      });
    },
    /** Two selected elements swap places (each takes the other's place). */
    swapPlaces() {
      if (this.refusesInTurnedGroup()) return;
      const members = this.freeMembers();
      if (this.group.length === 2 && this.group.some(item => editorLayers.isLocked(item))) { showToast(ui('editor.swapLocked')); return; }
      if (this.group.length !== 2 || members.length !== 2) { showToast(ui('editor.swapNeedsTwo')); return; }
      const [a, b] = members, middle = box => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
      const ma = middle(a.box), mb = middle(b.box);
      editorCanvas.change(() => { this.shift(a.item, mb.x - ma.x, mb.y - ma.y); this.shift(b.item, ma.x - mb.x, ma.y - mb.y); });
    },
    /** Equal space between the elements, between the first and the last one (left to right, or top to bottom). */
    spreadGroup(axis) {
      const members = this.freeMembers();
      if (members.length < 3) { showToast(ui('editor.spreadNeedsThree')); return; }
      const start = axis === 'x' ? 'left' : 'top', size = axis === 'x' ? 'width' : 'height';
      members.sort((a, b) => a.box[start] - b.box[start]);
      const first = members[0].box, last = members[members.length - 1].box;
      const used = members.reduce((sum, m) => sum + m.box[size], 0);
      const gap = (last[start] + last[size] - first[start] - used) / (members.length - 1);
      let position = first[start];
      const moves = members.map(({ item, box }) => { const delta = position - box[start]; position += box[size] + gap; return { item, delta }; });
      if (moves.every(move => Math.round(move.delta) === 0)) return;   // (already evenly spaced: no empty undo step)
      editorCanvas.change(() => moves.forEach(({ item, delta }) => this.shift(item, axis === 'x' ? delta : 0, axis === 'y' ? delta : 0)));
    },
    /** Deletes every member of the Shift+click group in one undo step. */
    deleteGroup() {
      if (this.group.length < 2 || editorLayers.refusesRemoval(this.group)) return;
      const members = this.group.slice();
      const leave = editorCanvas.leaving(members);
      editor.withCommandLabel('delete', () => editorCanvas.change(() => { this.group = []; members.forEach(item => item.remove()); editorCanvas.selected = null; }, { rerender: true }));   // (the group is recorded first: Undo brings all of them back selected)
      editorCanvas.selectElement(null);
      leave();
    },
    /** Arrow keys with a group: every freely placed element of it moves. */
    nudgeGroup([dx, dy]) {
      const layout = editorCanvas.groupLayoutMembers();   // items in the layout: placed freely where they are first, so all move
      const moving = () => this.frames().filter(item => editorCanvas.isFree(item) && !editorLayers.isLocked(item));   // a locked one stays
      if ((!moving().length && !layout.length)) return;
      [dx, dy] = editorCanvas.nudgeOnSlide(moving().concat(layout).map(item => editorCanvas.boxInStage(item)), [dx, dy]);   // (the group stops at the slide's edge)
      if (!dx && !dy) { if (editorCanvas.nudgeStopped !== this.group[0]) announce(ui('editor.nudgeAtEdge'), true); editorCanvas.nudgeStopped = this.group[0]; return; }   // (said once, as for one element)
      editorCanvas.nudgeStopped = null;
      editorCanvas.changeByKeys('editor.historyNudge', () => {
        if (layout.length) editorCanvas.freeTogether(layout);
        moving().forEach(item => this.shift(item, dx, dy));
      }, this.group.map(item => editorCanvas.pathOf(item).join('/')).join(','));   // (one run for the same chosen elements)
      if (layout.length) showToast(ui('editor.groupFreedToMove'));
    },
    /** Ctrl+D (or Duplicate) with several selected: each gets a copy right after itself; the copies are the new group. */
    duplicateGroup() {
      if (this.group.length < 2 || this.group.some(member => editorLayers.refusesInto(member))) return;
      const members = this.inDocumentOrder(this.group);
      editorCanvas.change(() => {
        const copies = members.map(member => {
          const copy = editorCanvas.freshCopy(member);
          editorCanvas.placeBlock(copy, member);
          return copy;
        });
        this.moveOffOthers(copies.filter(copy => editorCanvas.isFree(copy)));   // visible next to the originals
        editorCanvas.selected = copies[0];
        this.group = copies;
      }, { rerender: true, appear: true });
    },
