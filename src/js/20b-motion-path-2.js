//@ Section 20b: editorMotion methods for drawing a path and morph pairing, second half of 20b-motion-path.
//@ inside: const editorMotion = { ... } (from 20b-motion-path; the object ends here)
//@ uses: editor, editorCanvas, showToast, editorTools, state, scenes, editorLayers, escapeHtml (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 19-tools-animations-2, 02-state, 20-editor-extras, 03-helpers)
//@ where: editor-only
    /* ======== DRAW A PATH ======== */

    /** Turns drawing a path on or off (the editor shows it). */
    setDrawing(on) {
      this.drawing = !!on;
      if (editor.element) editor.element.classList.toggle('is-drawing-path', this.drawing);
    },
    /** ✎ Draw a path: on (for the selected element) or off again. */
    toggleDrawing() {
      if (!this.drawing) {
        const element = editorCanvas.selected;
        if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) { showToast(ui('editor.drawPathPick')); return; }
        if (editorTools.group.length > 1) { showToast(ui('editor.recordOneElement')); return; }
        if (editorLayers.refuses([element])) return;
        this.drawAt = this.playhead;   // ⏱: a path drawn now starts at the red line (stopping the slide takes the line away)
        if (editorTools.playStep >= 0 || this.playhead !== null) editorTools.stopPlaying();
        if (this.recording) this.setRecording(false);
        this.setDrawing(true);
        showToast(ui('editor.drawPathOn'));
      } else this.setDrawing(false);
      editor.renderPanel();
    },
    /** The press that starts the way: follow the pointer (a live line), let go: the path. Esc: nothing. */
    startPathDraw(event) {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();   // no selecting or dragging under it
      const element = editorCanvas.selected;
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      // the same checks as when it was switched on: the slide or the element may have changed since
      const refused = !element || !overlay || !editorCanvas.scene.contains(element) || editorTools.group.length > 1 || editorTools.playStep >= 0 ||
        editorLayers.refuses([element]);
      if (refused) { this.setDrawing(false); editor.renderPanel(); return; }
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'editor-path-drawing');
      svg.setAttribute('viewBox', '0 0 ' + CONFIG.stage.width + ' ' + CONFIG.stage.height);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.style.strokeWidth = (3 / editorCanvas.scale).toFixed(2) + 'px';
      svg.appendChild(line);
      overlay.appendChild(svg);
      const points = [Object.assign(editorCanvas.stagePoint(event), { t: performance.now() })];   // (t: when, for ⏱ Your speed)
      const draw = () => line.setAttribute('points', points.map(point => point.x.toFixed(1) + ',' + point.y.toFixed(1)).join(' '));
      draw();
      const onMove = moveEvent => {
        const point = editorCanvas.stagePoint(moveEvent), last = points[points.length - 1];
        const now = performance.now();
        if (Math.hypot(point.x - last.x, point.y - last.y) * editorCanvas.scale < 3 && !(this.timedPath && now - last.t > 120)) return;   // (⏱: standing still is part of the timing)
        point.t = now;
        points.push(point);
        draw();
      };
      const finish = make => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('keydown', onKey, true);
        svg.remove();
        this.setDrawing(false);
        if (make) this.makePath(element, points); else editor.renderPanel();
      };
      const onUp = () => finish(true);
      const onCancel = () => finish(false);
      const onKey = keyEvent => { if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); keyEvent.stopPropagation(); finish(false); } };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('keydown', onKey, true);
    },
    /** The drawn points (slide px) become the element's own animation: a keyframe per bend, the same speed all the way. */
    makePath(element, raw, exact, prepare) {   // exact: the points as they are (a ready shape), never simplified; prepare(): in the same undo step, first
      const lengthOf = list => list.reduce((sum, point, index) => index ? sum + Math.hypot(point.x - list[index - 1].x, point.y - list[index - 1].y) : 0, 0);
      if (raw.length < 2 || lengthOf(raw) < 12) { showToast(ui('editor.drawPathShort')); editor.renderPanel(); return; }
      let tolerance = CONFIG.editor.pathTolerancePx;
      const timedRaw = !exact && this.timedPath && raw.every(point => Number.isFinite(point.t));
      // ⏱: time counts as a third direction (a pause or a change of speed is a bend in time), so it is kept too
      const simplify = limit => (timedRaw ? simplifyLine3(raw, limit, CONFIG.editor.pathTimeWeight) : simplifyLine(raw, limit));
      let points = exact ? raw : simplify(tolerance);
      while (points.length > CONFIG.editor.pathMaxKeys && !exact) points = simplify(tolerance *= 1.5);
      const total = Math.max(1, lengthOf(points));
      // x and y follow the element's own (turned) sides: the way, turned back
      const angle = (parseFloat(element.style.rotate) || 0) * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
      const direction = index => {   // where the way goes at this point (out of it; at the end: into it), in degrees
        const from = points[Math.min(index, points.length - 2)], to = points[Math.min(index, points.length - 2) + 1];
        return Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
      };
      const start = points[0], baseTurn = direction(0);
      const timed = !exact && this.timedPath && Number.isFinite(points[0].t), drawnMs = timed ? Math.max(1, points[points.length - 1].t - points[0].t) : 0;
      let walked = 0, lastTurn = 0;
      const frames = points.map((point, index) => {
        if (index) walked += Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y);
        const dx = point.x - start.x, dy = point.y - start.y;
        const share = timed ? (point.t - points[0].t) / drawnMs : walked / total;   // ⏱: when you were there; else: how far along the way
        const frame = { at: index === points.length - 1 ? 100 : Math.round(share * 1000) / 10, x: Math.round(dx * cos + dy * sin), y: Math.round(-dx * sin + dy * cos) };
        if (this.orientPath) {
          let turn = direction(index) - baseTurn;
          while (turn - lastTurn > 180) turn -= 360;   // the short way round from the turn before
          while (turn - lastTurn < -180) turn += 360;
          frame.rotate = lastTurn = Math.round(turn);
          // a ready way that comes back where it started (◯, ∞): it ends turned all the way round, never a bit short
          if (exact && index === points.length - 1 && Math.hypot(point.x - start.x, point.y - start.y) < 1) frame.rotate = Math.round(lastTurn / 360) * 360;
        }
        return frame;
      }).filter((frame, index, list) => index === 0 || index === list.length - 1 || (frame.at > list[index - 1].at && frame.at < 100));   // never two keyframes at the same moment (the end point always stays)
      editor.nextLabel = ui('editor.historyDrawPath');
      editorCanvas.change(() => {
        if (prepare) prepare();
        const definitions = editor.animations();
        const definition = this.ownDefinition(definitions, element, 'path');
        definition.keyframes = frames;
        definition.easing = 'linear';   // the same speed all the way (a segment can get its own easing afterwards)
        if (timed) {   // ⏱: as long as you took; from the red line when it stood on a moment
          definition.duration = Math.round(Math.max(200, drawnMs));
          if (Number.isFinite(this.drawAt) && definition.trigger !== 'click') definition.delay = Math.round(this.drawAt);
        }
        editor.saveAnimations(definitions);
        if (!element.getAttribute('style')) element.removeAttribute('style');
      }, { rerender: true });
      editor.nextLabel = null;
      this.drawAt = null;
      showToast(ui('editor.drawPathDone', { count: frames.length }));
      runSafely('path preview', () => editorCanvas.previewAnimation());
    },

    /** The element's animation as its own, to change: a shared or ready-made one is copied first (it stays as it is
        for the others); none yet: a new one (prefix-name). Inside a change. */
    ownDefinition(definitions, element, prefix) {
      let name = element.getAttribute('data-animation');
      let definition = name && definitions[name];
      const shared = definition && editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length > 1;
      const ready = definition && hasOwn(ANIMATION_PRESETS, name);   // a quick animation's name: later quick buttons reuse it as it is
      if (definition && !shared && !ready) return definition;
      const base = animationName(prefix + '-' + (editorTools.labelOf(element) || 'element')) || prefix;
      let unique = base;
      for (let n = 2; hasOwn(definitions, unique); n++) unique = base + '-' + n;
      definitions[unique] = definition ? JSON.parse(JSON.stringify(definition)) : { trigger: element.hasAttribute('data-reveal-step') ? 'click' : 'slide', duration: CONFIG.editor.pathMs, delay: 0, repeat: 1, alternate: false };
      name = unique;
      element.setAttribute('data-animation', name);
      editorLayers.setSpeed(element, '');
      editorLayers.setEase(element, '');
      element.classList.remove('reveal');   // its own animation replaces the rise-in
      element.style.removeProperty('--order');
      unsplitText(element);   // the plain text first (the canvas copy would else be saved with its word spans)
      element.removeAttribute('data-split'); element.removeAttribute('data-split-effect'); element.removeAttribute('data-split-order');   // its animation decides how it appears
      return definitions[name];
    },
    /** Changes the elements' own animations in one undo step: changes = [{ element, edit(definition) }]. A ready-made or
        shared one is copied first (the others, and a later quick animation, keep theirs). Returns the elements as they are then. */
    changeOwn(label, changes) {
      const copied = changes.some(({ element }) => {
        const name = element.getAttribute('data-animation');
        return hasOwn(ANIMATION_PRESETS, name) || editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length > 1;
      });
      let elements = changes.map(change => change.element);
      if (copied && editorTools.playStep >= 0) {   // the still slide is what gets the new name
        const paths = elements.map(element => editorCanvas.pathOf(element));
        editorTools.stopPlaying();
        elements = paths.map(path => editorCanvas.elementAtPath(path));
      }
      const write = () => {
        const definitions = editor.animations();
        changes.forEach((change, at) => change.edit(copied ? this.ownDefinition(definitions, elements[at], 'motion') : definitions[elements[at].getAttribute('data-animation')]));
        editor.saveAnimations(definitions);
      };
      editor.nextLabel = label;
      if (copied) editorCanvas.change(write);
      else { editor.record(); write(); editor.changed(editor.selected); }
      editor.nextLabel = null;
      return elements;
    },
    /** `elements` as they are on the still slide: a ▶ Play or a scrubbed timeline is stopped first, which draws the canvas anew. */
    stillElements(elements) {
      if (editorTools.playStep < 0 && this.playhead === null) return elements;
      const paths = elements.map(element => editorCanvas.pathOf(element));
      editorTools.stopPlaying();
      return paths.map(path => editorCanvas.elementAtPath(path));
    },
    /** May the selected element get a path or a change of its animation now? (A toast says why not.) */
    canMove(element) {
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) { showToast(ui('editor.drawPathPick')); return false; }
      if (editorTools.group.length > 1) { showToast(ui('editor.recordOneElement')); return false; }
      return !editorLayers.refuses([element]);
    },
    /** ◯ ⌒ ∿ ∞: a ready way for the element (from where it is, CONFIG.editor.pathShapePx big), the same speed all the way. */
    pathShape(shape) {
      let element = editorCanvas.selected;
      if (!this.canMove(element)) return;
      [element] = this.stillElements([element]);
      if (this.drawing) this.setDrawing(false);
      const r = CONFIG.editor.pathShapePx, steps = CONFIG.editor.pathShapeSteps, points = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, turn = 2 * Math.PI * t;
        if (shape === 'circle') points.push({ x: r * Math.sin(turn), y: r - r * Math.cos(turn) });   // clockwise, back where it started
        else if (shape === 'arc') points.push({ x: r - r * Math.cos(Math.PI * t), y: -r * Math.sin(Math.PI * t) });   // a jump up and over to the right
        else if (shape === 'wave') points.push({ x: 3 * r * t, y: -r / 2 * Math.sin(2 * turn) });   // two waves to the right
        else points.push({ x: r * Math.sin(turn), y: r / 2 * Math.sin(2 * turn) });   // a figure 8 on its side, back where it started
      }
      this.makePath(element, points, true);
    },
    /** Follow a shape: two selected, an element (the one selected first) and a shape: the element goes to the start of the shape's
        outline and gets a path once along it (the shape stays where it is, e.g. as a track to see). One undo step. */
    followShape() {
      const group = editorTools.group;
      if (group.length !== 2) { showToast(ui('editor.followNeedsTwo')); return; }
      let element = editorCanvas.selected && group.includes(editorCanvas.selected) ? editorCanvas.selected : group[0];
      let shape = group.find(item => item !== element);
      if (!shape.matches('.shape')) { showToast(ui('editor.followNeedsShape')); return; }
      if (!editorCanvas.isFree(element)) { showToast(ui('editor.followNeedsFree')); return; }
      if (parseFloat(shape.style.rotate) || editorTools.refusesInTurnedGroup()) { if (parseFloat(shape.style.rotate)) showToast(ui('editor.followTurned')); return; }
      if (editorLayers.refuses([element])) return;
      [element, shape] = this.stillElements([element, shape]);
      let part = shape.querySelector('svg :is(path, polygon, rect, ellipse, circle, polyline, line)');
      if (!part || typeof part.getTotalLength !== 'function') return;
      // a path of several strokes (the cross): only its first one (between strokes the element would cut across)
      const strokes = part.matches('path') ? (part.getAttribute('d') || '').split(/(?=[Mm])/).filter(piece => piece.trim()) : [];
      let helper = null;
      if (strokes.length > 1) { helper = part.cloneNode(false); helper.setAttribute('d', strokes[0]); part.after(helper); part = helper; }
      // the boxes as they are, not as an animation of theirs ends in this still view (nor a preview that still plays)
      editorCanvas.stopPreview();
      element.classList.add('is-previewing'); shape.classList.add('is-previewing');
      const box = editorCanvas.boxInStage(shape), own = editorCanvas.boxInStage(element);
      element.classList.remove('is-previewing'); shape.classList.remove('is-previewing');
      const total = part.getTotalLength(), steps = CONFIG.editor.pathMaxKeys;
      const points = [];
      const flipX = shape.style.getPropertyValue('--flip-x').trim() === '-1', flipY = shape.style.getPropertyValue('--flip-y').trim() === '-1';   // a flipped shape (its drawing is mirrored)
      const view = shape.querySelector('svg').viewBox.baseVal, vw = view && view.width || 100, vh = view && view.height || 100;   // (a connector arrow draws in pixels)
      for (let i = 0; i <= steps; i++) { const p = part.getPointAtLength(total * i / steps); points.push({ x: box.left + (flipX ? vw - p.x : p.x) / vw * box.width, y: box.top + (flipY ? vh - p.y : p.y) / vh * box.height }); }
      if (helper) helper.remove();
      const start = points[0];
      editorTools.group = [];
      editorTools.drawGroup();
      editorCanvas.selectElement(element);
      this.makePath(element, points, true, () => editorTools.shift(element, start.x - (own.left + own.width / 2), start.y - (own.top + own.height / 2)));   // its middle on the start of the outline
    },
    /** ⇄: the animation played backwards (a rise-in becomes a sink-out): the keyframes in the other order, each easing turned round. */
    reverseAnimation() {
      let element = editorCanvas.selected;
      if (!this.canMove(element)) return;
      const definitions = editor.animations(), name = element.getAttribute('data-animation');
      if (!name || !definitions[name]) return;
      const { repeat, alternate } = definitions[name];
      if (alternate && (repeat === 'infinite' || Number(repeat) % 2 === 0)) { showToast(ui('editor.reverseAlternate')); return; }   // there and back: backwards it is the same
      [element] = this.stillElements([element]);
      editor.nextLabel = ui('editor.historyReverse');
      editorCanvas.change(() => {
        const fresh = editor.animations();
        const definition = this.ownDefinition(fresh, element, 'reversed');
        const frames = sortedKeyframes(definition);
        // a frame's ease is the way to the next one: backwards it belongs to the frame after it, turned round
        definition.keyframes = frames.map((frame, index) => {
          const copy = Object.assign({}, frame, { at: Math.round((100 - frame.at) * 10) / 10 });
          delete copy.ease;
          const before = frames[index - 1];
          if (before && before.ease) copy.ease = reversedEasing(before.ease);
          return copy;
        }).reverse();
        definition.easing = reversedEasing(definition.easing || 'ease-out');   // (none: it plays ease-out)
        editor.saveAnimations(fresh);
      }, { rerender: true });
      editor.nextLabel = null;
      showToast(ui('editor.reversed'));
      runSafely('reverse preview', () => editorCanvas.previewAnimation());
    },

    /* ======== MORPH PAIRING ======== */

    /** The elements with the same morph name on the next and the previous slide. */
    morphPartners(element) {
      const name = element.getAttribute('data-morph');
      const scenes = editor.modelScenes(), index = scenes.indexOf(editor.selected);
      const find = scene => (name && scene ? scene.querySelector('[data-morph="' + CSS.escape(name) + '"]') : null);
      return { to: find(scenes[index + 1]), from: index > 0 ? find(scenes[index - 1]) : null, index };
    },
    /** The elements of `scene` that can be a Morph partner: MORPH_CANDIDATES and texts of their own, not inside drawings or notes. */
    morphCandidates(scene) {
      if (!scene) return [];
      const ownText = node => !INLINE_TAGS.has(node.tagName) && Array.from(node.childNodes).some(child => child.nodeType === 3 && child.nodeValue.trim());   // a block with text of its own
      return Array.from(scene.querySelectorAll('*')).filter(node => (node.matches(MORPH_CANDIDATES) || ownText(node)) && !node.closest('svg, .speaker-notes, template, [hidden]') &&
        !(node.matches('img') && node.parentElement.matches('.image-frame')) && (editorTools.textOf(node) || node.matches('img, .image-frame, .video-frame, .shape')));
    },
    /** The Morph group of the Element tab: the name, where it glides to and from, Pair with the next slide. */
    morphSectionHtml(element) {
      const { to, from, index } = this.morphPartners(element);
      const hasNext = !!editor.modelScenes()[index + 1];
      const where = (node, number) => ui('editor.morphWhere', { label: editorTools.labelOf(node), number });
      return '<h4 data-ui="editor.sectionMorph"></h4>' +
        editor.field('editor.morphName', '<input data-element-field="morph" value="' + escapeHtml(element.getAttribute('data-morph') || '') + '">', ui('editor.morphNote')) +
        (to ? '<p class="editor-note morph-link">→ ' + escapeHtml(ui('editor.morphTo', { where: where(to, index + 2) })) + '</p>' : '') +
        (from ? '<p class="editor-note morph-link">← ' + escapeHtml(ui('editor.morphFrom', { where: where(from, index) })) + '</p>' : '') +
        (hasNext ? '<div class="editor-buttons"><button data-action="morph-pair" data-ui="editor.morphPair" data-ui-title="editor.morphPairTooltip"></button></div>' : '');
    },
    /** The next slide's elements to choose from. */
    openMorphPicker(button) {
      const element = editorCanvas.selected;
      const scenes = editor.modelScenes(), index = scenes.indexOf(editor.selected), next = scenes[index + 1];
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) { showToast(ui('editor.morphPick')); return; }
      if (!next) { showToast(ui('editor.morphNoNext')); return; }
      const current = this.morphPartners(element).to;
      const list = this.morphCandidates(next);
      const seen = node => { if (!node) return false; const box = node.getBoundingClientRect(); return box.width > 0 && box.left >= 0 && box.right <= window.innerWidth && box.top >= 0 && box.bottom <= window.innerHeight; };   // (a hidden dock's button is off-screen)
      const anchor = [button, editor.element.querySelector('.editor-quickbar:not([hidden]) [data-action="bar-animate"]'), editor.element.querySelector('.editor-menubar [data-menu-id="animate"]')].find(seen) || editor.element.querySelector('.editor-menubar');
      const labels = list.map(node => editorTools.labelOf(node));
      const nameOf = (label, i) => labels.filter(other => other === label).length > 1 ? label + ' · ' + ui('editor.morphPlace', { number: i + 1, count: list.length }) : label;   // (the same words twice: told apart by their place in the list)
      editorLayers.openList(anchor, 'editor-morph-menu', '<p class="editor-note">' + escapeHtml(ui('editor.morphPickNote', { number: index + 2 })) + '</p>' +
        (list.length ? list.map((node, i) => '<button data-action="morph-choose" data-index="' + i + '"' + (node === current ? ' class="is-current"' : '') + '>' + escapeHtml(nameOf(labels[i], i)) + '</button>').join('')
          : '<p class="editor-note">' + escapeHtml(ui('editor.morphNothing')) + '</p>'));
    },
    /** Gives the element and the chosen one on the next slide the same morph name (one undo step). */
    pairMorph(choice) {
      editorLayers.closeHistory();
      const element = editorCanvas.selected;
      const scenes = editor.modelScenes(), index = scenes.indexOf(editor.selected), next = scenes[index + 1];
      const target = this.morphCandidates(next)[choice];
      if (!element || !target) return;
      const own = element.getAttribute('data-morph'), theirs = target.getAttribute('data-morph');
      const has = (scene, morph) => !!(scene && morph && scene.querySelector('[data-morph="' + CSS.escape(morph) + '"]'));
      const ownChain = has(scenes[index - 1], own), theirChain = has(scenes[index + 2], theirs);
      let name = theirChain && !ownChain ? theirs : own || theirs;   // the target already glides on to the slide after: keep its name
      const renameChain = ownChain && theirChain && own !== theirs;   // both glide on: the target's way onwards takes this name
      // every element whose morph name changes: none of them may be locked
      const named = (scene, morph) => (scene && morph ? Array.from(scene.querySelectorAll('[data-morph="' + CSS.escape(morph) + '"]')) : []);
      const onwardOnes = renameChain ? scenes.slice(index + 2).map(scene => named(scene, theirs)[0]) : [];
      if (editorLayers.refuses([element, target].concat(named(next, name), named(editorCanvas.scene, name), onwardOnes.slice(0, onwardOnes.findIndex(node => !node) >>> 0)))) return;
      if (!name) {
        const used = new Set(Array.from(editor.model.querySelectorAll('[data-morph]')).map(node => node.getAttribute('data-morph')));
        const base = animationName(editorTools.labelOf(element)) || 'morph';
        name = base;
        for (let n = 2; used.has(name); n++) name = base + '-' + n;
      }
      editor.nextLabel = ui('editor.historyMorph');
      editorCanvas.change(() => {
        next.querySelectorAll('[data-morph="' + CSS.escape(name) + '"]').forEach(old => { if (old !== target) old.removeAttribute('data-morph'); });   // one partner on that slide
        editorCanvas.scene.querySelectorAll('[data-morph="' + CSS.escape(name) + '"]').forEach(old => { if (old !== element) old.removeAttribute('data-morph'); });   // and on this one
        if (renameChain) {   // the slides after: the element that carried the target's name onwards gets this name
          for (let i = index + 2; i < scenes.length; i++) {
            const onward = scenes[i].querySelector('[data-morph="' + CSS.escape(theirs) + '"]');
            if (!onward || scenes[i].querySelector('[data-morph="' + CSS.escape(name) + '"]')) break;
            onward.setAttribute('data-morph', name);
            editor.changed(onward);
          }
        }
        target.setAttribute('data-morph', name);
        element.setAttribute('data-morph', name);
        editor.changed(target);
      });
      editor.nextLabel = null;
      editor.renderSlideList();
      showToast(ui('editor.morphPaired', { label: editorTools.labelOf(target), number: index + 2 }));
    },

    /** Dragging a dot of the motion path: that keyframe's x and y (one undo step). */
    dragPathDot(event) {
      const dot = event.target.closest('.motion-dot');
      const element = editorCanvas.selected;
      if (!dot || !element || event.button !== 0 || editorLayers.refuses([element])) return;
      event.preventDefault();
      event.stopPropagation();
      const definitions = editor.animations(), name = element.getAttribute('data-animation');
      if (!definitions[name]) return;
      const frames = sortedKeyframes(definitions[name]), index = Number(dot.dataset.index), frame = frames[index];
      const start = { x: Number(frame.x) || 0, y: Number(frame.y) || 0, clientX: event.clientX, clientY: event.clientY, cx: Number(dot.getAttribute('cx')), cy: Number(dot.getAttribute('cy')) };
      let moved = null;
      const onMove = moveEvent => {
        const dx = (moveEvent.clientX - start.clientX) / editorCanvas.scale, dy = (moveEvent.clientY - start.clientY) / editorCanvas.scale;
        const angle = (parseFloat(element.style.rotate) || 0) * Math.PI / 180;   // into the element's own (turned) sides
        moved = { x: Math.round(start.x + dx * Math.cos(angle) + dy * Math.sin(angle)), y: Math.round(start.y - dx * Math.sin(angle) + dy * Math.cos(angle)) };
        dot.setAttribute('cx', start.cx + dx);
        dot.setAttribute('cy', start.cy + dy);
      };
      const onUp = upEvent => {
        window.removeEventListener('pointermove', onMove);
        ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, onUp));
        if (moved && upEvent.type === 'pointercancel') { dot.setAttribute('cx', start.cx); dot.setAttribute('cy', start.cy); return; }   // (taken over by the browser: the dot goes back)
        if (!moved) return;
        Object.assign(frame, moved);
        editor.nextLabel = ui('editor.historyPath');
        editorCanvas.change(() => {   // its own animation (a shared or ready-made one is copied first)
          const fresh = editor.animations();
          this.ownDefinition(fresh, element, 'path').keyframes = frames;
          editor.saveAnimations(fresh);
        }, { rerender: true });
        editor.nextLabel = null;
      };
      window.addEventListener('pointermove', onMove);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, onUp));
    },
  };
