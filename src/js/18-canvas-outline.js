//@ Section 18: editorCanvas methods for the selection outline, effect hints, click tags and free placement (setFree, Reset the layout).
//@ inside: const editorCanvas = { ... } (from 18-canvas-select-numbers)
//@ uses: ANIMATION_PRESETS, hasOwn, runSafely, editorComments, editorCaptions, editorMotion, editorCommands, playAgain, editorLayers, editorTouch, CONFIG, editorTools, effectsIn, editor, effectTitle, effectFirstClick, effectTarget, ui, revealStepOf, animationLabel, animationBaseName, stage, showToast, duotone, dupFill (from 03-helpers, 18-editor-canvas, 20-editor-comments, 17-editor-captions, 20b-editor-motion, 20c-commands-menus, 03c-interface, 20-editor-extras, 01-config, 19-tools-animations-2, 07-effects-registry, 17-editor-core-editor, 04-texts, 02-state, 13-themes, 20e-editor-layout-chip, 20f-editor-touch-start)
//@ where: editor-only
    /** When the selected element (or a box around it) is still moving in (a new slide's entrance), the selection is drawn again once that has ended. */
    redrawAfterEntrance() {
      const element = this.selected;
      if (!element || this.entranceFor === element || typeof element.getAnimations !== 'function') return;
      const moving = [];
      for (let node = element; node && node !== this.stageElement; node = node.parentElement) node.getAnimations().forEach(animation => { const timing = animation.effect && animation.effect.getComputedTiming(); if (animation.playState === 'running' && timing && Number.isFinite(timing.endTime)) moving.push(animation); });
      if (!moving.length) return;
      this.entranceFor = element;
      Promise.all(moving.map(animation => animation.finished.catch(() => null))).then(() => {
        if (this.entranceFor === element) this.entranceFor = null;
        if (this.selected === element && editor.isOpen()) runSafely('selection after entrance', () => this.drawSelection());
      });
    },
    /** The outline of the selection and its drag handles (free elements only). */
    drawSelection(typing) {   // `typing`: words were typed; the rest is drawn again only when the box changed
      const outline = this.stageElement && this.stageElement.querySelector('.editor-selection');
      if (!outline) return;
      const drawHints = () => {
        runSafely('effect hints', () => this.drawEffectHints());
        runSafely('comment pins', () => editorComments.drawPins());
        runSafely('caption preview', () => editorCaptions.drawPreview());   // a long caption at its place
      };
      if (!this.selected || !this.scene || !this.scene.contains(this.selected)) { drawHints(); this.drawDuplicateGhost(); this.typedBox = null; outline.hidden = true; this.arrivedAt = null; editorMotion.drawPath(); editorCommands.placeBar(); return; }
      let box = this.boxInStage(this.selected);
      // a turned element: the outline is its own box, turned the same way (the handles turn with it)
      const angle = (parseFloat(this.selected.style.rotate) || 0) + this.turnAbove(this.selected);   // (in a turned group: turned with it)
      if (angle) {
        const width = this.selected.offsetWidth, height = this.selected.offsetHeight;
        box = { left: box.left + box.width / 2 - width / 2, top: box.top + box.height / 2 - height / 2, width, height };
      }
      const boxKey = [this.selected, box.left, box.top, box.width, box.height, angle].join();
      if (typing && boxKey === this.typedBox) return;
      this.typedBox = boxKey;
      drawHints();
      outline.hidden = false;
      if (this.arrivedAt !== this.selected) { this.arrivedAt = this.selected; playAgain(outline, 'is-arriving'); }   // (the outline and handles ease in once per selected element, not at every drag step)
      Object.assign(outline.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px', rotate: angle ? angle + 'deg' : '' });
      if (!typing) this.redrawAfterEntrance();   // (round 256: drawn while the element still rises in, the frame would stay where it was half-way)
      outline.style.setProperty('--outline-turn', angle + 'deg');   // the angle label stays upright (css/13)
      outline.classList.toggle('is-free', this.isFree(this.selected));
      outline.classList.toggle('can-reorder', !this.isFree(this.selected) && this.canReorder(this.selected));
      outline.classList.toggle('can-free-resize', this.canFreeResize(this.selected));   // a picture in the layout: its corners size it (css/13)
      outline.classList.toggle('is-group', this.selected.hasAttribute('data-group'));   // a group: its members scale with it when it is resized   // a block in the layout: the move grip
      outline.classList.toggle('is-locked', editorLayers.isLocked(this.selected));   // no drag handles (section 20)
      if (this.typeHintFor && this.typeHintFor !== this.selected) this.typeHintFor = null;   // an item taken by a click on its text: the next click types (the hint goes with the selection)
      if (this.typeHintFor) outline.setAttribute('data-hint', ui('editor.clickAgainToType')); else outline.removeAttribute('data-hint');
      const onScreen = { width: box.width * this.scale, height: box.height * this.scale };
      outline.classList.toggle('is-small', editorTouch.on && ((onScreen.width < 80 && onScreen.height < 80) || Math.min(onScreen.width, onScreen.height) < 32));   // (a finger: a small element keeps one corner and the grip, css/13)
      outline.classList.toggle('is-short', onScreen.height < CONFIG.editor.handlePx * 3.2);   // (round 247: a box shorter than about three handles on screen: no top and bottom middle handles, the corners size it; the turn dot keeps clear, css/13)
      outline.classList.toggle('is-slim', onScreen.width < CONFIG.editor.handlePx * 3.2);   // (the same for the left and right middle handles of a thin box)
      // near an edge of the slide the handles move inside, where they can be reached (the slide cuts off what is outside)
      const handle = CONFIG.editor.handlePx / this.scale;   // a handle's size in slide pixels (the same size on screen at any zoom)
      outline.classList.toggle('is-near-top', box.top < handle * 3.2);
      outline.classList.toggle('is-narrow', box.width < handle * 7);   // (round 246: near the top the turn dot goes beside the top middle handle; too narrow for that, under it, css/13)
      outline.classList.toggle('is-near-left', box.left < handle / 2);
      outline.classList.toggle('is-tight-left', editorTouch.on && outline.classList.contains('can-reorder') && this.gripBlocked(box, handle));   // (a finger: another element stands where the grip would be, so it goes above the corner)
      outline.classList.toggle('is-near-right', CONFIG.stage.width - (box.left + box.width) < handle * 1.5);
      outline.classList.toggle('is-near-bottom', CONFIG.stage.height - (box.top + box.height) < handle * 2.2);
      // a box hanging well past an edge: that side's handles go (pulled inside they would lie over its middle, where a press must move it, css/13)
      const off = this.offEdges(box, handle);
      ['left', 'top', 'right', 'bottom'].forEach(side => outline.classList.toggle('is-off-' + side, off[side]));
      outline.style.setProperty('--off-left', Math.max(0, -box.left) + 'px');   // how far the outline sticks out of the slide (e.g. turned)
      outline.style.setProperty('--off-top', Math.max(0, -box.top) + 'px');
      outline.style.setProperty('--off-right', Math.max(0, box.left + box.width - CONFIG.stage.width) + 'px');
      outline.style.setProperty('--off-bottom', Math.max(0, box.top + box.height - CONFIG.stage.height) + 'px');
      const mid = this.visibleMiddle(box, angle);   // the middle handles sit at the middle of the part on the slide (a box hanging past an edge, css/13)
      outline.style.setProperty('--mid-x', mid.x + 'px');
      outline.style.setProperty('--mid-y', mid.y + 'px');
      editorMotion.drawPath();   // its way over the slide (section 20b)
      this.drawDuplicateGhost();   // where the next Ctrl+D puts a copy, after a Ctrl+D or a copying drag
      editorTools.drawGroup();   // the boxes of several selected elements, then the bar above the selection (drawGroup places it, section 20c)
    },
    /** The sides of `box` (slide pixels) whose handles go because it hangs more than `handle` past that edge; a side goes only while the opposite one stays (a box past both edges keeps its handles, pulled inside). */
    offEdges(box, handle) {
      const past = { left: -box.left > handle, top: -box.top > handle, right: box.left + box.width - CONFIG.stage.width > handle, bottom: box.top + box.height - CONFIG.stage.height > handle };
      if (past.left && past.right) past.left = past.right = false;
      if (past.top && past.bottom) past.top = past.bottom = false;
      return past;
    },
    /** The middle of the part of `box` (slide pixels) that lies on the slide, from its top left corner: { x, y } (a turned box: its own middle). */
    visibleMiddle(box, angle) {
      if (angle) return { x: box.width / 2, y: box.height / 2 };
      const from = { x: Math.max(0, -box.left), y: Math.max(0, -box.top) };
      const to = { x: Math.min(box.width, CONFIG.stage.width - box.left), y: Math.min(box.height, CONFIG.stage.height - box.top) };
      return { x: Math.round(to.x > from.x ? (from.x + to.x) / 2 : box.width / 2), y: Math.round(to.y > from.y ? (from.y + to.y) / 2 : box.height / 2) };
    },
    /** The places of the copies that Fill the row (`grid` false) or Make a grid (true) add from the copy whose box is `box` (slide pixels), at the step `step` ({ dx, dy, gap }),
        with `before` copies of the row before it: [{ dx, dy, column }] from that copy (`column`: the copy of the row it repeats, 0 = this one, -1 the one before), every one wholly
        on the slide, at most CONFIG.editor.fillMax; copies that would lie over each other give none. The row goes on while it fits; a grid (a straight step) adds the whole row again under it
        (beside it for a column), else above (left of) it. { places, columns, rows, down }: columns along the step, rows across it, down for a vertical step; no places: nothing to add. */
    duplicateFillPlan(box, rawStep, before, grid) {
      const step = { dx: Math.round(rawStep.dx), dy: Math.round(rawStep.dy), gap: Math.round(rawStep.gap) };   // (whole pixels: the copies line up)
      const near = 0.5;   // (round 246: a box measured on the scaled canvas is off by a hair, 159.99998 for 160: half a pixel past an edge still fits)
      const fits = (dx, dy) => box.left + dx >= -near && box.top + dy >= -near && box.left + dx + box.width <= CONFIG.stage.width + near && box.top + dy + box.height <= CONFIG.stage.height + near;
      const most = CONFIG.editor.fillMax, places = [];
      const down = !step.dx;   // (a vertical step: the "row" is a column, say so: { down })
      if (step.gap < 0) return { places, columns: before + 1, rows: 1, down };   // (copies over each other, as the first Ctrl+D cascades: no row to fill)
      let after = 0;
      while (after < most && fits((after + 1) * step.dx, (after + 1) * step.dy)) { after++; places.push({ dx: after * step.dx, dy: after * step.dy, column: 0 }); }
      const columns = before + 1 + after;
      if (!grid) return { places, columns, rows: 1, down };
      if (step.dx && step.dy) return { places: [], columns, rows: 1, down };   // (a slanted step: no grid)
      const across = step.dx ? { dx: 0, dy: Math.round(box.height) + step.gap } : { dx: Math.round(box.width) + step.gap, dy: 0 };
      const row = Array.from({ length: columns }, (unused, index) => index - before);
      const rowFits = sign => n => row.every(k => fits(k * step.dx + sign * n * across.dx, k * step.dy + sign * n * across.dy));
      const sign = rowFits(1)(1) ? 1 : -1, more = rowFits(sign);
      let rows = 1;
      while (more(rows) && places.length + columns <= most) { row.forEach(k => places.push({ dx: k * step.dx + sign * rows * across.dx, dy: k * step.dy + sign * rows * across.dy, column: Math.min(k, 0) })); rows++; }
      return rows > 1 ? { places, columns, rows, down } : { places: [], columns, rows: 1, down };
    },
    /** Where the next Ctrl+D puts a copy of the element now at `here` ({x, y}: its --x, --y) that was copied from `last` ({x, y}), its box `box` (slide pixels): { dx, dy, gap } (the step, and the room between the two boxes), or null (no step, or the copy would leave the slide). */
    duplicateGhostStep(last, here, box) {
      const dx = here.x - last.x, dy = here.y - last.y;
      if (!dx && !dy) return null;
      const left = box.left + dx, top = box.top + dy;
      const near = 0.5;   // (half a pixel of measuring noise, as duplicateFillPlan)
      if (left < -near || top < -near || left + box.width > CONFIG.stage.width + near || top + box.height > CONFIG.stage.height + near) return null;
      return { dx, dy, gap: Math.round(Math.abs(dx) >= Math.abs(dy) ? Math.abs(dx) - box.width : Math.abs(dy) - box.height) };
    },
    /** The faint ghost where the next Ctrl+D lands (smart duplicate: as far again), with the room between the copies; only for the copy just made (lastDuplicate), never saved (overlay). */
    drawDuplicateGhost() {
      const overlay = this.stageElement && this.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      let ghost = overlay.querySelector(':scope > .editor-dup-ghost');
      const last = this.lastDuplicate, element = this.selected;
      const mine = !!last && !!element && !!this.scene && this.scene.contains(element) && this.isFree(element) && editorTools.group.length < 2 && !(parseFloat(element.style.rotate) || 0) &&
        last.slide === (editor.selected && editor.selected.getAttribute('data-name')) && last.path === String(this.selectedPath);
      const box = mine ? this.boxInStage(element) : null;
      const step = mine ? this.duplicateGhostStep(last, { x: this.freeValue(element, '--x'), y: this.freeValue(element, '--y') }, box) : null;
      dupFill.draw(step && { element, box, step });   // (Fill the row, Make a grid: a chip beside the ghost)
      if (!step) { if (ghost) ghost.hidden = true; return; }
      if (!ghost) {
        ghost = document.createElement('div');
        ghost.className = 'editor-dup-ghost';
        ghost.setAttribute('aria-hidden', 'true');
        overlay.insertBefore(ghost, overlay.firstChild);   // (under the selection outline)
      }
      ghost.hidden = false;
      Object.assign(ghost.style, { left: box.left + step.dx + 'px', top: box.top + step.dy + 'px', width: box.width + 'px', height: box.height + 'px' });
      ghost.setAttribute('data-label', ui(step.gap >= 0 ? 'editor.dupGhostGap' : 'editor.dupGhost', { key: keyWords(ui('editor.key_ctrlD')), gap: step.gap }));
      ghost.classList.toggle('is-bare', dupFill.inGhost || box.width * this.scale < CONFIG.editor.ghostWordsMin.width || box.height * this.scale < CONFIG.editor.ghostWordsMin.height);   // (round 246: no words where they would not fit, or under the fill chip; round 247: nor where the copy's handles would cover them)
    },
    /** True when another element of the slide lies under the move grip that a finger gets outside the left edge of `box` (a card beside it: the grip would cover that card's words). */
    gripBlocked(box, handle) {
      const rect = this.stageElement.getBoundingClientRect(), x = rect.left + (box.left - 8 - handle * .8) * this.scale;
      return [-1, 0, 1].some(step => document.elementsFromPoint(x, rect.top + (box.top + box.height / 2 + step * handle) * this.scale).some(found => this.scene.contains(found) && found !== this.scene && !found.contains(this.selected) && !this.selected.contains(found)));
    },
    /** Effects never run on the editable canvas, so it shows only their texts as written (a gauge: "72%"). Each effect
        that plays gets a faint outline and a small label ("Gauge · plays when presenting", or for one that waits for a
        click "Odometer · 1,284 · starts on click 1") in the overlay: aria-hidden,
        no clicks, never saved (the overlay is not part of the slide). */
    drawEffectHints() {
      const overlay = this.stageElement.querySelector('.editor-overlay');
      if (!overlay || !this.scene) return;
      const seen = new Set();   // (a poll: one hint over its list, not one per bar)
      const definitions = editor.animations(), known = name => hasOwn(ANIMATION_PRESETS, name) || hasOwn(definitions, name);   // (an animation's copy is named as the one it copies)
      const found = effectsIn(this.scene).filter(([effect, element]) => (effect.build || effect.enter || effect.step) && element.getClientRects().length)
        .map(([effect, element]) => [effect, element.closest('.fx-poll-list') || element]).filter(([, element]) => !seen.has(element) && seen.add(element))
        .concat(editor.panelTab !== 'animations' ? [] : Array.from(this.scene.querySelectorAll('[data-animation]')).filter(element => !seen.has(element) && !element.closest('.speaker-notes') && element.getClientRects().length).map(element => [null, element]));   // (round 301: an element's own animation gets its mark too, while the Animations tab is open, as the click numbers: "Bounce in · starts on click 1")
      const hints = Array.from(overlay.querySelectorAll(':scope > .editor-fx-hint'));
      while (hints.length > found.length) hints.pop().remove();
      found.forEach(([effect, element], index) => {
        let hint = hints[index];
        if (!hint) {
          hint = document.createElement('div');
          hint.className = 'editor-fx-hint';
          hint.setAttribute('aria-hidden', 'true');
          hint.appendChild(document.createElement('span'));
          overlay.insertBefore(hint, overlay.firstChild);   // (under the selection outline)
          hints[index] = hint;
        }
        // one that waits for a click names it and what it shows: "Odometer · 1,284 · starts on click 1"
        const name = effect ? effectTitle(effect) : animationLabel(animationBaseName(element.getAttribute('data-animation'), known)), click = effect ? effectFirstClick(effect, element) : revealStepOf(element), target = effect ? effectTarget(effect, element) : '';
        const label = !click ? ui(effect ? 'editor.fxHint' : 'editor.animHint', { name }) : ui(target ? 'editor.fxHintClickTarget' : 'editor.fxHintClick', { name, target, step: click });
        if (hint.firstChild.textContent !== label) hint.firstChild.textContent = label;
        const box = this.boxInStage(element);
        Object.assign(hint.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' });
        hint.classList.toggle('is-low', box.top < 28 / this.scale || this.scale < .35);   // (a slide shown very small, as on a phone: the label inside its box, not over the heading above)
      });
      this.drawStepTags();
    },
    /** While the Animations tab is open: a small tag with its click number ("1", "2") at the corner of every element that appears on a click (overlay, never saved). */
    drawStepTags() {
      const overlay = this.stageElement && this.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      const found = editor.panelTab === 'animations' && this.scene ? Array.from(this.scene.querySelectorAll('[data-reveal-step]')).filter(element => revealStepOf(element) > 0 && element.getClientRects().length) : [];
      const tags = Array.from(overlay.querySelectorAll(':scope > .editor-step-tag'));
      while (tags.length > found.length) tags.pop().remove();
      found.forEach((element, index) => {
        const tag = tags[index] || overlay.appendChild(Object.assign(document.createElement('span'), { className: 'editor-step-tag' }));
        tag.setAttribute('aria-hidden', 'true');
        tag.textContent = revealStepOf(element);
        const box = this.boxInStage(element);
        Object.assign(tag.style, { left: box.left + 'px', top: box.top + 'px' });
      });
    },
    /** An element's box in stage pixels (the canvas is scaled). */
    boxInStage(element) {
      const stageBox = this.stageElement.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return { left: (box.left - stageBox.left) / this.scale, top: (box.top - stageBox.top) / this.scale, width: box.width / this.scale, height: box.height / this.scale };
    },

    /* ---- Free placement: drag, resize, guides ---- */
    isFree(element) { return !!element && element.classList.contains('is-free'); },
    /** The box a free element is placed in: its nearest positioned parent (the slide, or e.g. a card). */
    freeParentOf(element) { return element.parentElement && this.scene.contains(element.parentElement) ? element.parentElement : this.scene; },
    /** The box --x / --y count from: the padding box of the free element's parent, in stage pixels. */
    freeOrigin(element) {
      const parent = this.freeParentOf(element);
      const box = this.boxInStage(parent);
      return { left: box.left + parent.clientLeft, top: box.top + parent.clientTop, width: parent.clientWidth, height: parent.clientHeight };
    },
    /** A free member's place (--x, --y, size w by h) counted outside its group `box`: its middle, turned with the group around the group's middle, then back to its corner; `turn` is the group's angle. */
    outOfGroup(box, x, y, w, h) {
      const turn = parseFloat(box.style.rotate) || 0, radians = turn * Math.PI / 180, cos = Math.cos(radians), sin = Math.sin(radians);
      const middle = { x: box.offsetWidth / 2, y: box.offsetHeight / 2 };
      const cx = x + w / 2 - middle.x, cy = y + h / 2 - middle.y;
      return { x: this.freeValue(box, '--x') + middle.x + cx * cos - cy * sin - w / 2, y: this.freeValue(box, '--y') + middle.y + cx * sin + cy * cos - h / 2, turn };
    },
    /** An element's own angle (a style value) plus `turn`, as a style value between -180 and 180 degrees ('' for none). */
    angleSum(own, turn) {
      const angle = (((parseFloat(own) || 0) + turn) % 360 + 540) % 360 - 180;
      return angle ? angle + 'deg' : '';
    },
    /** The angle of everything an element lies in, up to the slide. */
    turnAbove(element) {
      let turn = 0;
      for (let node = element.parentElement; node && node !== this.scene; node = node.parentElement) turn += parseFloat(node.style.rotate) || 0;
      return turn;
    },
    /** A move of [dx, dy] slide pixels as the change of the element's own --x and --y: they count along the sides of a turned group. */
    alongGroup(element, dx, dy) {
      const turn = this.turnAbove(element) * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn);
      return turn ? [dx * cos + dy * sin, dy * cos - dx * sin].map(value => Math.round(value * 100) / 100) : [dx, dy];
    },
    /** Place freely on (measured where it is now, or at `measured`) or off (back into the layout). */
    setFree(element, on, measured) {
      if (on) {
        const rotation = element.style.rotate;
        element.style.rotate = '';   // measure the element itself, not the box around its rotated shape
        const box = measured ? measured.box : this.boxInStage(element);   // (measured: before others left the layout, freeTogether)
        const contentWidth = measured ? measured.contentWidth : parseFloat(getComputedStyle(element).width) || box.width;
        const parentBox = this.freeOrigin(element);
        element.classList.add('is-free');
        element.style.setProperty('--x', Math.round(box.left - parentBox.left) + 'px');
        element.style.setProperty('--y', Math.round(box.top - parentBox.top) + 'px');
        element.style.setProperty('--w', Math.round(contentWidth) + 'px');   // the CSS width (inside padding and border), as --w sets it
        // taking it out of the layout can move its box (e.g. a card that centres its content): correct once
        const moved = this.boxInStage(element);
        element.style.setProperty('--x', Math.round(this.freeValue(element, '--x') + box.left - moved.left) + 'px');
        element.style.setProperty('--y', Math.round(this.freeValue(element, '--y') + box.top - moved.top) + 'px');
        element.style.rotate = rotation;
      } else {
        element.classList.remove('is-free');
        ['--x', '--y', '--w', '--h'].forEach(name => element.style.removeProperty(name));
      }
      if (!element.getAttribute('style')) element.removeAttribute('style');
      this.markFreeHolder(element.parentElement);
    },
    /** A slide's layout column holding a freely placed part gets the saved class holds-free (css 4: its list stays close under the heading, by that part); without one it goes. */
    markFreeHolder(column) {
      if (column && column.matches('section.scene > .content')) column.classList.toggle('holds-free', !!column.querySelector(':scope > .is-free'));
    },
    /** A free element's --x, --y, --w or --h in slide pixels (0 when not set). */
    freeValue(element, name) { return parseFloat(element.style.getPropertyValue(name)) || 0; },
    /** Slide › Reset the layout (as PowerPoint's Reset): every part of the layout that was dragged out of its place, sized
        or turned goes back into the layout. What was put on the slide itself (a text box, a shape) stays where it is. */
    resetLayout() {
      if (!this.scene) return;
      const moved = Array.from(this.scene.querySelectorAll('.is-free')).filter(element => element.parentElement !== this.scene && !element.closest('[data-group]') && !element.parentElement.closest('.is-free') && !editorLayers.isLocked(element));   // (a locked layer stays as it is)
      // rows and columns whose order was changed by dragging (data-editor-home: each part's first place)
      const homes = Array.from(this.scene.querySelectorAll('[data-editor-home]')).filter(element => !editorLayers.isLocked(element));
      // a row or column with a locked part keeps its order (and the first places, for a reset after unlocking)
      const rows = Array.from(new Set(homes.map(element => element.parentElement))).filter(parent => !Array.from(parent.children).some(child => editorLayers.isLocked(child)));
      if (!moved.length && !rows.length) { showToast(ui('editor.resetNothing')); return; }
      this.selectElement(null);
      editor.nextLabel = ui('editor.historyResetLayout');
      try {
        // (its turn and its place in front of or behind the others go too: back in the layout, a z-index could hide it behind the slide)
        this.change(() => {
          moved.forEach(element => { this.setFree(element, false); ['rotate', 'z-index'].forEach(name => element.style.removeProperty(name)); if (!element.getAttribute('style')) element.removeAttribute('style'); });
          rows.forEach(parent => {   // (the parts with a first place go back in that order; a copy made since keeps its spot)
            const children = Array.from(parent.children), place = child => Number(child.getAttribute('data-editor-home'));
            const first = children.filter(child => child.hasAttribute('data-editor-home')).sort((a, b) => place(a) - place(b));
            let next = 0;
            children.map(child => (child.hasAttribute('data-editor-home') ? first[next++] : child)).forEach(child => parent.appendChild(child));
            first.forEach(child => child.removeAttribute('data-editor-home'));
          });
        }, { rerender: true });
      } finally { editor.nextLabel = null; }
      editor.undoToast(ui('editor.resetDone', { count: moved.length + rows.length }));
    },
    /** Where a text's size and line height go: a shape's text takes them from its shape (so they scale from its 28 px). */
    /** Gets circled draws its ring as the element's ::after, outside its box: not on a picture, a frame that cuts what
        sticks out (overflow), or an element whose ::after is already its own (a roadmap line, a quote mark, a date's stroke). */
    /** A click effect that only some elements can have: Gets ticked (a point of a list), Gets circled (see below), Strike (words only). */
    effectFits(element, effect) {
      if (effect === 'tick') return element.matches('.big-list > li');
      if (effect === 'circled') return this.canBeCircled(element);
      if (effect === 'strike' && effect !== element.getAttribute('data-reveal-effect')) return !element.matches('img, video, .image-frame, .video-frame, .qr-code') && !!element.textContent.trim();   // (a line through words: not on a picture or a shape without text; kept if it has it already)
      // a duotone image (an SVG filter in its look): Chrome cannot animate a filter list with one in it (kept if it has it already)
      if (['blur', 'glow'].includes(effect) && effect !== element.getAttribute('data-reveal-effect') && element.style.getPropertyValue('--image-look').trim().startsWith('url(')) return false;
      return true;
    },
    /** True when the Gets circled ring can show around the element (it draws outside its box). */
    canBeCircled(element) {
      if (element.getAttribute('data-reveal-effect') === 'circled') return true;
      if (element.matches('img, video, .quote, .image-frame, .video-frame, .qr-code')) return false;
      return getComputedStyle(element).overflow === 'visible' && getComputedStyle(element, '::after').content === 'none';
    },
    /** The element that holds the text size: a shape's text takes it from its shape. */
    sizeHolderOf(element) { return element && element.matches('.shape > .shape-text') ? element.parentElement : element; },
    /** Several selected (Shift+click) and one of them is dragged or nudged: they all move together. */
    movesAsGroup() { return editorTools.group.length > 1 && editorTools.group.includes(this.selected); },
    /** …and the selected one can move with them (free, or a layout item that can be placed freely; a table cell cannot). */
    canMoveAsGroup() { return this.movesAsGroup() && (this.isFree(this.selected) || this.groupLayoutMembers().includes(this.selected)); },
    /** The selection's items that are still in the layout and can be placed freely (not locked, not inside another
        selected one, not a table's rows or cells): placed freely where they are first, so the whole selection moves. */
    groupLayoutMembers() {
      const group = editorTools.group;
      if (group.some(item => editorLayers.isLocked(item) && !this.isFree(item))) return [];   // a locked one in the layout would slide into the others' places: none leave it
      return group.filter(item => this.scene && item !== this.scene && this.scene.contains(item) && !this.isFree(item) && !editorLayers.isLocked(item) &&
        !group.some(other => other !== item && other.contains(item)) && !item.matches('.speaker-notes, .slide-footer, table.data-table :is(thead, tbody, tr, td, th)'));
    },
