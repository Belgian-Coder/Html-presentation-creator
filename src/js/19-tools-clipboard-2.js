//@ Section 19: editorTools methods for select all, the group box and several elements (align, fill an area); continues in 19-tools-arrange.
//@ inside: const editorTools = { ... } (from 19-tools-paste)
//@ uses: editor, editorCanvas, showToast, CONFIG, editorLayers, stage, escapeHtml, ui (from 17-editor-core-editor, 01-config, 20-editor-extras, 02-state, 04-texts)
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
      const [x, y] = editorCanvas.alongGroup(item, dx, dy), whole = x === dx && y === dy ? Math.round : value => value;   // (in a turned group: not rounded, or a run of presses drifts)
      item.style.setProperty('--x', whole(editorCanvas.freeValue(item, '--x') + x) + 'px');
      item.style.setProperty('--y', whole(editorCanvas.freeValue(item, '--y') + y) + 'px');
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
