//@ Section 20b: editorMotion methods for Record, the easing window, motion path, draw a path, morph pairing.
//@ inside: const editorMotion = { ... } (from 20b-editor-motion; the object ends here)
//@ uses: editor, editorCanvas, showToast, editorTools, state, scenes, editorLayers, escapeHtml (from 17-editor-core, 18-editor-canvas, 03-helpers, 19-tools-animations, 02-state, 20-editor-extras)
//@ where: editor-only
    /* ======== RECORD ======== */

    setRecording(on) {
      this.recording = !!on;
      if (editor.element) editor.element.classList.toggle('is-recording', this.recording);
    },
    toggleRecording() {
      if (this.drawing) this.setDrawing(false);
      if (editorCode.running) editorTools.stopPlaying();   // scripts ran on the playing copy: never written (section 20e)
      if (!this.recording && this.playhead === null) this.scrubTo(1000);   // a moment to record at
      if (!this.recording) editorTools.clearCanvasZoom();   // Record moves things on the slide as it is, not zoomed in
      this.setRecording(!this.recording);
      editor.renderPanel();
      if (this.recording) showToast(ui('editor.recordOn'));
    },
    /** After a drag in Record: the move (or turn) becomes a keyframe at the playhead instead of a new place. True when it did. */
    recordDrag(element, mode, before, styleBefore) {
      if (!this.records(mode)) return false;
      const current = this.shownValues(element);   // what its animation shows now, at the playhead (paused)
      const angle = (parseFloat(before.styleRotate) || 0) * Math.PI / 180;
      let change;
      if (mode === 'move') {
        // the keyframe's x and y follow the element's own (turned) sides: the drag, turned back
        const dx = editorCanvas.freeValue(element, '--x') - before.left, dy = editorCanvas.freeValue(element, '--y') - before.top;
        change = { x: dx * Math.cos(angle) + dy * Math.sin(angle), y: -dx * Math.sin(angle) + dy * Math.cos(angle) };
      } else {
        const turned = (parseFloat(element.style.rotate) || 0) - before.rotate;
        change = { rotate: ((turned % 360) + 540) % 360 - 180 };   // the short way round
      }
      element.setAttribute('style', styleBefore);   // its place stays; the keyframe moves it
      if (!styleBefore) element.removeAttribute('style');
      if (Object.values(change).every(value => Math.abs(value) < 0.5)) return true;
      this.addKey(element, this.playhead, change, current);
      return true;
    },
    /** The values the element's animation shows now (x, y, scale, rotate from its transform; opacity), or null without one. */
    shownValues(element) {
      if (!element.hasAttribute('data-animation')) return null;
      const style = getComputedStyle(element);
      const matrix = new DOMMatrixReadOnly(style.transform === 'none' ? undefined : style.transform);
      const shown = { x: matrix.e, y: matrix.f, scale: Math.round(Math.hypot(matrix.a, matrix.b) * 1000) / 1000, rotate: Math.round(Math.atan2(matrix.b, matrix.a) * 1800 / Math.PI) / 10, opacity: Math.round(clamp(Number(style.opacity) / (parseFloat(element.style.getPropertyValue('--element-opacity')) || 1), 0, 1) * 1000) / 1000 };   // (its own opacity, Style, taken out: a keyframe holds the animation's part)
      // stretched or slanted: the matrix no longer tells scale and turn apart (they are then worked out from the keyframes)
      const definition = editor.animations()[element.getAttribute('data-animation')];
      if (definition && sortedKeyframes(definition).some(frame => ['scaleX', 'scaleY', 'skew'].some(key => frame[key] !== undefined && frame[key] !== ''))) { delete shown.scale; delete shown.rotate; }
      const shift = definition && originShift(definition.origin);
      if (shift) {   // its own turning point: the matrix's move holds the turn around it; taken out again (x = e − o + M·o)
        const ox = parseFloat(shift[0]) / 100 * element.offsetWidth, oy = parseFloat(shift[1]) / 100 * element.offsetHeight;
        shown.x = Math.round((matrix.e - ox + matrix.a * ox + matrix.c * oy) * 10) / 10;
        shown.y = Math.round((matrix.f - oy + matrix.b * ox + matrix.d * oy) * 10) / 10;
      }
      return shown;
    },
    /** Adds (or changes) a keyframe of the element's own animation at `ms` after the slide came on: its values there plus `change`. */
    addKey(element, ms, change, current) {
      if (ms <= 0) { showToast(ui('editor.recordLater')); return; }
      const definitions = editor.animations();
      let name = element.getAttribute('data-animation');
      let definition = name && definitions[name];
      if (definition && definition.trigger === 'click') { showToast(ui('editor.recordSlideOnly')); return; }
      if (definition && (definition.repeat === 'infinite' || Number(definition.repeat) > 1)) { showToast(ui('editor.recordOnce')); return; }   // a keyframe of one run only
      editor.nextLabel = ui('editor.historyRecord');
      editorCanvas.finishTyping();
      editor.record();
      editor.nextLabel = null;
      const shared = definition && (hasOwn(ANIMATION_PRESETS, name.replace(/(-\d+)+$/, '')) || editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length > 1);   // (a built-in entrance's name is reused by Animations: a recorded move gets its own)
      if (!definition || shared) {   // its own animation (a shared one stays as it is for the others)
        let base = animationName((shared ? name : 'motion') + '-' + (editorTools.labelOf(element) || 'element')) || 'motion';
        let unique = base;
        for (let n = 2; hasOwn(definitions, unique); n++) unique = base + '-' + n;
        definitions[unique] = definition ? JSON.parse(JSON.stringify(definition))
          : { trigger: 'slide', duration: ms, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0 }, { at: 100 }] };
        name = unique;
        definition = definitions[name];
        element.setAttribute('data-animation', name);
        editorLayers.setSpeed(element, '');
        editorLayers.setEase(element, '');
        element.classList.remove('reveal');   // its own animation replaces the rise-in
        element.style.removeProperty('--order');
        if (!element.getAttribute('style')) element.removeAttribute('style');
      }
      // keyframes in ms from the slide's start, every value filled in (a missing one would jump to its default)
      const delay = Math.max(0, Number(definition.delay) || 0), duration = Math.max(1, Number(definition.duration) || 800);
      const used = KEYFRAME_FIELDS.filter(key => key !== 'at' && (key in change || sortedKeyframes(definition).some(frame => frame[key] !== undefined && frame[key] !== '')));
      let keys = sortedKeyframes(definition).map(frame => Object.assign({}, frame, { time: delay + frame.at / 100 * duration }));
      const valueAt = (key, time) => {
        const known = keys.filter(frame => frame[key] !== undefined && frame[key] !== '').map(frame => ({ time: frame.time, value: Number(frame[key]) }));
        if (!known.length) return KEYFRAME_DEFAULTS[key];
        if (time <= known[0].time) return known[0].value;
        for (let i = 1; i < known.length; i++) if (time <= known[i].time) return known[i - 1].value + (known[i].value - known[i - 1].value) * (time - known[i - 1].time) / Math.max(1, known[i].time - known[i - 1].time);
        return known[known.length - 1].value;
      };
      keys.forEach(frame => used.forEach(key => { if (frame[key] === undefined || frame[key] === '') frame[key] = valueAt(key, frame.time); }));
      let target = keys.find(frame => Math.abs(frame.time - ms) < 20);
      if (!target) {
        target = { time: ms };
        keys.push(target);
      }
      // the values at that moment: as shown on the slide (with the animation's easing), else worked out from the keyframes
      used.forEach(key => { target[key] = current && definition.keyframes && key in current ? current[key] : (target[key] !== undefined && target[key] !== '' ? target[key] : valueAt(key, ms)); });
      Object.keys(change).forEach(key => { target[key] = Math.round((Number(target[key]) || 0) + change[key]); });
      keys.sort((a, b) => a.time - b.time);
      const start = keys[0].time, end = keys[keys.length - 1].time, length = Math.max(1, end - start);
      definition.delay = Math.round(start);
      definition.duration = Math.round(length);
      definition.keyframes = keys.map(frame => {
        const copy = Object.assign({}, frame, { at: Math.round((frame.time - start) / length * 1000) / 10 });
        delete copy.time;
        return copy;
      });
      // two keyframes at the same moment (e.g. 0 and 0): keep the later one
      definition.keyframes = definition.keyframes.filter((frame, index, list) => index === list.length - 1 || list[index + 1].at !== frame.at);
      editor.saveAnimations(definitions);
      editorCanvas.writeBack();
      editor.renderAll();
    },

    /* ======== EASING WINDOW ======== */

    /** Opens the easing window for the segment that starts at keyframe `index` of the element's animation. */
    openEase(anchor, element, index) {
      const name = element && element.getAttribute('data-animation');
      const definition = name && editor.animations()[name];
      if (!definition) return;
      this.closeEase();
      const frames = sortedKeyframes(definition);
      if (index >= frames.length - 1) return;
      const value = frames[index].ease || '';
      const box = document.createElement('div');
      box.className = 'editor-menu editor-ease';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', ui('editor.easeTitle'));
      this.easeWindow = { box, element, name, index, value, anchor };
      box.innerHTML = '<p class="editor-menu-heading">' + escapeHtml(ui('editor.easeHeading', { from: frames[index].at, to: frames[index + 1].at })) + '</p>' +
        '<div class="ease-presets">' + EASE_CHOICES.map(([key, label]) => '<button data-ease="' + key + '"' + (key === value ? ' class="is-current"' : '') + ' title="' + escapeHtml(ui(label)) + '">' +
          easeCurveSvg(segmentEasing(key) || segmentEasing(definition.easing === 'elastic' ? 'back-out' : 'smooth') || 'ease') + '<span>' + escapeHtml(ui(label)) + '</span></button>').join('') + '</div>' +
        '<div class="ease-custom"><svg class="ease-editor" viewBox="-20 -40 240 280" width="200" height="232" aria-hidden="true"><path class="ease-grid" d="M0 200H200V0H0Z"/><line class="ease-arm ease-arm-1"/><line class="ease-arm ease-arm-2"/><path class="ease-line"/><circle class="ease-handle" data-handle="1" r="9"/><circle class="ease-handle" data-handle="2" r="9"/></svg>' +
        '<div><label class="editor-field"><span>' + escapeHtml(ui('editor.easeCss')) + '</span><input class="ease-css" spellcheck="false"></label>' +
        '<div class="ease-preview"><span class="ease-dot"></span></div>' +
        '<div class="editor-buttons"><button data-ease-action="copy">' + escapeHtml(ui('editor.easeCopy')) + '</button><button data-ease-action="paste"' + (this.copiedEase === null ? ' disabled' : '') + '>' + escapeHtml(ui('editor.easePaste')) + '</button></div></div></div>';
      editor.element.appendChild(box);
      // beside the right panel, at the height of what was clicked (it never covers the timeline you work in)
      const place = anchor.getBoundingClientRect();
      const panel = anchor.closest('.editor-panel') || anchor.closest('.editor-panel-body');
      const left = panel ? panel.getBoundingClientRect().left - box.offsetWidth - 10 : place.left;
      box.style.left = clamp(left, 8, window.innerWidth - box.offsetWidth - 8) + 'px';
      box.style.top = clamp(place.top + place.height / 2 - box.offsetHeight / 2, 8, Math.max(8, window.innerHeight - box.offsetHeight - 8)) + 'px';
      fitMenuOnScreen(box);
      this.showEase(value);
      box.addEventListener('click', clickEvent => {
        const preset = clickEvent.target.closest('[data-ease]');
        const action = clickEvent.target.closest('[data-ease-action]');
        if (preset) this.applyEase(preset.dataset.ease);
        else if (action && action.dataset.easeAction === 'copy') { this.copiedEase = this.easeWindow.value; box.querySelector('[data-ease-action="paste"]').disabled = false; showToast(ui('editor.easeCopied')); }
        else if (action && action.dataset.easeAction === 'paste' && this.copiedEase !== null) this.applyEase(this.copiedEase);
      });
      box.querySelector('.ease-css').addEventListener('change', changeEvent => {
        const text = changeEvent.target.value.trim();
        if (!text || segmentEasing(text)) this.applyEase(text); else { showToast(ui('editor.easeBad')); this.showEase(this.easeWindow.value); }
      });
      box.querySelector('.ease-editor').addEventListener('pointerdown', downEvent => this.dragHandle(downEvent));
      box.querySelector('.ease-editor').addEventListener('dblclick', clickEvent => {   // double-click a handle: that end straight again
        const handle = clickEvent.target.closest('.ease-handle');
        const css = segmentEasing(this.easeWindow && this.easeWindow.value) || segmentEasing('smooth');
        const values = ((css.match(/^cubic-bezier\(([^)]*)\)$/) || [])[1] || '.4,0,.2,1').split(',').map(Number);
        if (!handle) return;
        const straight = handle.dataset.handle === '1' ? [0, 0, values[2], values[3]] : [values[0], values[1], 1, 1];
        this.applyEase('cubic-bezier(' + straight.join(', ') + ')');
      });
      box.addEventListener('keydown', keyEvent => {
        if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); keyEvent.stopPropagation(); this.closeEase(true); }
        else if (!keyEvent.ctrlKey && !keyEvent.metaKey) keyEvent.stopPropagation();   // typing here never reaches the slide (Ctrl+S, Ctrl+Z still work)
      });
      this.easeOutside = outsideEvent => { if (!box.contains(outsideEvent.target)) this.closeEase(); };
      document.addEventListener('pointerdown', this.easeOutside, true);
      const current = box.querySelector('.is-current') || box.querySelector('[data-ease]');
      if (current) current.focus();
    },
    /** The easing window shows `value`: the current preset, the curve with its handles, the text and the moving dot. */
    showEase(value) {
      const state = this.easeWindow;
      if (!state) return;
      state.value = value;
      const box = state.box;
      box.querySelectorAll('[data-ease]').forEach(button => button.classList.toggle('is-current', button.dataset.ease === value));
      const css = segmentEasing(value) || segmentEasing('smooth');
      box.querySelector('.ease-css').value = (segmentEasing(value) || '').startsWith('cubic-bezier') ? segmentEasing(value) : value;   // a curve as CSS, a spring or step by name
      const bezier = (css.match(/^cubic-bezier\(([^)]*)\)$/) || [])[1];
      const handles = bezier ? bezier.split(',').map(Number) : null;
      const editorSvg = box.querySelector('.ease-editor');
      editorSvg.classList.toggle('is-fixed', !handles);   // springs, hold, steps: drawn, no handles
      const f = easingFunction(css), points = [];
      for (let i = 0; i <= 60; i++) { const t = i / 60; points.push((t * 200).toFixed(1) + ' ' + (200 - f(t) * 200).toFixed(1)); }
      editorSvg.querySelector('.ease-line').setAttribute('d', 'M' + points.join('L'));
      if (handles) {
        const [x1, y1, x2, y2] = handles;
        const set = (selector, attributes) => Object.keys(attributes).forEach(key => editorSvg.querySelector(selector).setAttribute(key, attributes[key]));
        set('[data-handle="1"]', { cx: x1 * 200, cy: 200 - y1 * 200 });
        set('[data-handle="2"]', { cx: x2 * 200, cy: 200 - y2 * 200 });
        set('.ease-arm-1', { x1: 0, y1: 200, x2: x1 * 200, y2: 200 - y1 * 200 });
        set('.ease-arm-2', { x1: 200, y1: 0, x2: x2 * 200, y2: 200 - y2 * 200 });
      }
      const dot = box.querySelector('.ease-dot');
      dot.getAnimations().forEach(animation => animation.cancel());
      dot.animate([{ left: '0%' }, { left: '100%' }], { duration: 1100, easing: css, iterations: Infinity, direction: 'alternate', endDelay: 250 });
    },
    /** Dragging a handle of the curve: a cubic-bezier of your own (x between 0 and 1; y may overshoot). */
    dragHandle(event) {
      const handle = event.target.closest('.ease-handle');
      const state = this.easeWindow;
      if (!handle || !state) return;
      event.preventDefault();
      const svg = handle.ownerSVGElement;
      const css = segmentEasing(state.value) || segmentEasing('smooth');
      const start = ((css.match(/^cubic-bezier\(([^)]*)\)$/) || [])[1] || '.4,0,.2,1').split(',').map(Number);
      let values = start.slice();
      const toCurve = moveEvent => {
        const point = svg.createSVGPoint();
        point.x = moveEvent.clientX; point.y = moveEvent.clientY;
        const local = point.matrixTransform(svg.getScreenCTM().inverse());
        return { x: clamp(local.x / 200, 0, 1), y: clamp((200 - local.y) / 200, -1, 2) };
      };
      const which = handle.dataset.handle === '1' ? 0 : 2;
      const onMove = moveEvent => {
        const point = toCurve(moveEvent);
        values[which] = Math.round(point.x * 100) / 100;
        values[which + 1] = moveEvent.shiftKey ? (which === 0 ? 0 : 1) : Math.round(point.y * 100) / 100;   // Shift: flat
        this.showEase('cubic-bezier(' + values.join(', ') + ')');
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (values.join() !== start.join()) this.applyEase('cubic-bezier(' + values.join(', ') + ')');
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    /** Writes the easing into the keyframe (one undo step) and shows how it moves now. */
    applyEase(value) {
      const state = this.easeWindow;
      if (!state) return;
      const definitions = editor.animations();
      const definition = definitions[state.name];
      if (!definition) return;
      const frames = sortedKeyframes(definition);
      if (!frames[state.index]) return;
      if ((frames[state.index].ease || '') === value) { this.showEase(value); return; }
      editor.nextLabel = ui('editor.historyEase');
      editor.record();
      editor.nextLabel = null;
      if (value) frames[state.index].ease = value; else delete frames[state.index].ease;
      definition.keyframes = frames;
      editor.saveAnimations(definitions);
      editor.changed(editor.selected);
      this.showEase(value);
      const anchorPath = state.anchor && state.anchor.dataset.path;
      editor.renderPanel();
      if (anchorPath !== undefined) {   // the window stays at its segment (the panel was drawn again)
        const again = editor.element.querySelector('.anim-segment[data-path="' + anchorPath + '"][data-index="' + state.index + '"], [data-action="motion-ease-row"][data-index="' + state.index + '"]');
        if (again) state.anchor = again;
      }
      if (editorCanvas.selected === state.element) runSafely('ease preview', () => editorCanvas.previewAnimation());
    },
    /** True when it was open. */
    closeEase(focusBack) {
      const state = this.easeWindow;
      if (!state) return false;
      state.box.remove();
      this.easeWindow = null;
      document.removeEventListener('pointerdown', this.easeOutside, true);
      if (focusBack && state.anchor && state.anchor.isConnected) state.anchor.focus();
      return true;
    },

    /* ======== MOTION PATH ======== */

    /** Does the element's own animation move it (a path to show, smooth, add points to)? */
    hasPath(element) {
      const definition = element && editor.animations()[element.getAttribute('data-animation')];
      return !!definition && sortedKeyframes(definition).some(frame => (frame.x !== undefined && frame.x !== '' && Number(frame.x)) || (frame.y !== undefined && frame.y !== '' && Number(frame.y)));
    },
    /** The selected element's way over the slide (its keyframes' x and y): a dotted line, a dot per keyframe. */
    drawPath() {
      const overlay = editorCanvas.stageElement && editorCanvas.stageElement.querySelector('.editor-overlay');
      if (!overlay) return;
      let svg = overlay.querySelector('.editor-motion-path');
      const element = editorCanvas.selected;
      const definition = element && editorCanvas.scene && editorCanvas.scene.contains(element) && editor.animations()[element.getAttribute('data-animation')];
      const frames = definition ? sortedKeyframes(definition) : [];
      const moves = frames.some(frame => (frame.x !== undefined && frame.x !== '') || (frame.y !== undefined && frame.y !== ''));
      const base = (element && element.getAttribute('data-animation') || '').replace(/(-\d+)+$/, '');
      const preset = hasOwn(ANIMATION_PRESETS, base) && JSON.stringify(sortedKeyframes(ANIMATION_PRESETS[base])) === JSON.stringify(frames);   // (a built-in entrance, as it came: no path to edit, and double-click works; a recorded move shows its path)
      if (!moves || preset) { if (svg) svg.remove(); return; }
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'editor-motion-path');
        svg.setAttribute('viewBox', '0 0 ' + CONFIG.stage.width + ' ' + CONFIG.stage.height);
        svg.addEventListener('pointerdown', event => this.dragPathDot(event));
        if (!this.pathDoubleClickReady) {   // a double-click on a dot: that keyframe goes; on the line (not on the element): a keyframe there
          this.pathDoubleClickReady = true;
          document.addEventListener('dblclick', event => this.onPathDoubleClick(event), true);
        }
        overlay.insertBefore(svg, overlay.firstChild);   // under the selection's handles
      }
      const box = editorCanvas.boxInStage(element);
      const { points } = this.pathOnSlide(element, frames);
      const dotSize = 7 / editorCanvas.scale;
      const line = points.map(point => point.x.toFixed(1) + ',' + point.y.toFixed(1)).join(' ');
      svg.innerHTML = '<polyline points="' + line + '" style="stroke-width:' + (2 / editorCanvas.scale).toFixed(2) + 'px; stroke-dasharray:' + (6 / editorCanvas.scale).toFixed(1) + ' ' + (5 / editorCanvas.scale).toFixed(1) + '"/>' +
        // no dot where the element itself is now (dragging it there moves the element)
        points.map((point, index) => Math.hypot(point.x - (box.left + box.width / 2), point.y - (box.top + box.height / 2)) < 16 ? '' : '<circle class="motion-dot" data-index="' + index + '" cx="' + point.x.toFixed(1) + '" cy="' + point.y.toFixed(1) + '" r="' + dotSize.toFixed(1) + '"><title>' + escapeHtml(ui('editor.pathDotTooltip', { at: frames[index].at })) + '</title></circle>').join('');
    },
    /** The keyframes' x and y as points on the slide, and back (toFrame: a point on the slide as the x and y of a keyframe). */
    pathOnSlide(element, frames) {
      // where it is now, minus how far its animation moves it now: its own place
      const box = editorCanvas.boxInStage(element);
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform === 'none' ? undefined : getComputedStyle(element).transform);
      // the keyframes' x and y follow the element's own (turned) sides: turned onto the slide
      const angle = (parseFloat(element.style.rotate) || 0) * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle);
      const onSlide = (x, y) => ({ x: x * cos - y * sin, y: x * sin + y * cos });
      const shownOffset = onSlide(matrix.e, matrix.f);
      const middle = { x: box.left + box.width / 2 - shownOffset.x, y: box.top + box.height / 2 - shownOffset.y };
      const value = (frame, key) => Number.isFinite(Number(frame[key])) && frame[key] !== '' ? Number(frame[key]) : 0;
      const points = frames.map(frame => { const offset = onSlide(value(frame, 'x'), value(frame, 'y')); return { x: middle.x + offset.x, y: middle.y + offset.y }; });
      const toFrame = point => { const dx = point.x - middle.x, dy = point.y - middle.y; return { x: Math.round(dx * cos + dy * sin), y: Math.round(-dx * sin + dy * cos) }; };
      return { points, toFrame };
    },
    /** The element's path to change (one undo step): change(frames) gets its keyframes, sorted; false: nothing changed. */
    editPath(label, change) {
      const element = editorCanvas.selected;
      if (!element || editorLayers.refuses([element])) return;
      const definitions = editor.animations(), name = element.getAttribute('data-animation');
      if (!definitions[name]) return;
      const frames = sortedKeyframes(definitions[name]);
      if (change(frames, element) === false) return;
      editor.nextLabel = ui(label);
      editorCanvas.change(() => {   // its own animation (a shared or ready-made one is copied first: the others keep theirs)
        const fresh = editor.animations();
        this.ownDefinition(fresh, element, 'path').keyframes = frames;
        editor.saveAnimations(fresh);
      }, { rerender: true });
      editor.nextLabel = null;
    },
    /** Is the pointer on the selected element's motion path (within 10 screen px of its line, not on the element itself)? */
    nearPath(event) {
      const element = editorCanvas.selected, stage = editorCanvas.stageElement;
      if (!element || !stage || !stage.querySelector('.editor-motion-path') || event.target.closest('.editor-move, .editor-handle, .editor-rotate, .motion-dot')) return false;
      if (editorCanvas.scene && editorCanvas.scene.contains(event.target) && !editorCanvas.isEmptySpot(event.target)) return false;   // another element under the line: it gets the click
      const definition = editor.animations()[element.getAttribute('data-animation')];
      if (!definition) return false;
      const at = editorCanvas.stagePoint(event), box = editorCanvas.boxInStage(element);
      if (at.x >= box.left && at.x <= box.left + box.width && at.y >= box.top && at.y <= box.top + box.height) return false;   // on the element: its own clicks (typing, dragging)
      const { points } = this.pathOnSlide(element, sortedKeyframes(definition));
      return points.slice(1).some((b, i) => {
        const a = points[i], length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
        const t = length ? clamp(((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / length, 0, 1) : 0;
        return Math.hypot(a.x + (b.x - a.x) * t - at.x, a.y + (b.y - a.y) * t - at.y) * editorCanvas.scale < 10;
      });
    },
    onPathDoubleClick(event) {
      const stage = editorCanvas.stageElement, element = editorCanvas.selected;
      if (!editor.isOpen() || !stage || !element || !stage.contains(event.target) || !stage.querySelector('.editor-motion-path')) return;
      const dot = event.target.closest('.motion-dot');
      if (dot) { event.preventDefault(); event.stopPropagation(); this.removePathPoint(Number(dot.dataset.index)); return; }
      if (!this.nearPath(event)) return;
      event.preventDefault();
      event.stopPropagation();
      this.addPathPoint(event);
    },
    /** A double-click on the path: a keyframe there (at its share of the time between the two around it; the rest in between too). */
    addPathPoint(event) {
      const at = editorCanvas.stagePoint(event);
      this.editPath('editor.historyPathPoint', (frames, element) => {
        const { points, toFrame } = this.pathOnSlide(element, frames);
        let best = null;
        for (let i = 0; i < points.length - 1; i++) {   // the nearest piece of the line, and how far along it
          const a = points[i], b = points[i + 1], length = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
          const t = length ? clamp(((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / length, 0, 1) : 0;
          const distance = Math.hypot(a.x + (b.x - a.x) * t - at.x, a.y + (b.y - a.y) * t - at.y);
          if (!best || distance < best.distance) best = { i, t, distance };
        }
        if (!best) return false;
        const before = frames[best.i], after = frames[best.i + 1];
        const time = Math.round((before.at + (after.at - before.at) * best.t) * 10) / 10;
        if (time - before.at < 0.5 || after.at - time < 0.5) { showToast(ui('editor.pathPointTooClose')); return false; }
        const frame = { at: time };
        const set = value => value !== undefined && value !== '' && Number.isFinite(Number(value));
        KEYFRAME_FIELDS.filter(key => key !== 'at' && key !== 'x' && key !== 'y' && frames.some(other => set(other[key]))).forEach(key => {   // (a blank side: its normal value)
          const a = set(before[key]) ? Number(before[key]) : KEYFRAME_DEFAULTS[key], b = set(after[key]) ? Number(after[key]) : KEYFRAME_DEFAULTS[key];
          frame[key] = Math.round((a + (b - a) * best.t) * 100) / 100;
        });
        const a = points[best.i], b = points[best.i + 1];
        Object.assign(frame, toFrame({ x: a.x + (b.x - a.x) * best.t, y: a.y + (b.y - a.y) * best.t }));   // on the line itself: the way stays as it was
        if (before.ease) frame.ease = before.ease;   // both halves of the piece keep its easing
        frames.splice(best.i + 1, 0, frame);
      });
    },
    /** A double-click on a dot: that keyframe goes (two stay). */
    removePathPoint(index) {
      this.editPath('editor.historyPathPointRemove', frames => {
        if (frames.length <= 2 || !frames[index]) { showToast(ui('editor.tlKeyLast')); return false; }
        frames.splice(index, 1);
      });
    },
    /** 〰 Smooth: the path becomes a curve through its keyframes (more keyframes in between, at the same moments). */
    smoothPath() {
      this.editPath('editor.historyPathSmooth', frames => {
        const moving = frames.filter(frame => (frame.x !== undefined && frame.x !== '') || (frame.y !== undefined && frame.y !== ''));
        if (moving.length < 3) { showToast(ui('editor.pathSmoothNeedsThree')); return false; }
        const n = frames.length, steps = n <= 6 ? 4 : n <= 12 ? 3 : 2;
        if ((n - 1) * steps + 1 > CONFIG.editor.pathMaxKeys * 2) { showToast(ui('editor.pathSmoothTooMany')); return false; }
        const value = (frame, key) => (Number.isFinite(Number(frame[key])) && frame[key] !== '' ? Number(frame[key]) : KEYFRAME_DEFAULTS[key]);
        const closed = value(frames[0], 'x') === value(frames[n - 1], 'x') && value(frames[0], 'y') === value(frames[n - 1], 'y');
        const point = i => frames[closed ? (i + n - 1) % (n - 1) : clamp(i, 0, n - 1)];   // a way that comes back: it goes on round
        const result = [];
        for (let i = 0; i < n - 1; i++) {
          const p0 = point(i - 1), p1 = frames[i], p2 = frames[i + 1], p3 = point(i + 2);
          result.push(Object.assign({}, p1));
          for (let s = 1; s < steps; s++) {
            const t = s / steps, t2 = t * t, t3 = t2 * t;
            const curve = key => 0.5 * (2 * value(p1, key) + (-value(p0, key) + value(p2, key)) * t + (2 * value(p0, key) - 5 * value(p1, key) + 4 * value(p2, key) - value(p3, key)) * t2 + (-value(p0, key) + 3 * value(p1, key) - 3 * value(p2, key) + value(p3, key)) * t3);   // Catmull-Rom
            const frame = { at: Math.round((p1.at + (p2.at - p1.at) * t) * 10) / 10, x: Math.round(curve('x')), y: Math.round(curve('y')) };
            KEYFRAME_FIELDS.filter(key => !['at', 'x', 'y'].includes(key) && frames.some(other => other[key] !== undefined && other[key] !== '')).forEach(key => {   // (a blank side: its normal value)
              frame[key] = Math.round((value(p1, key) + (value(p2, key) - value(p1, key)) * t) * 100) / 100;
            });
            if (frame.at > p1.at && frame.at < p2.at) result.push(frame);   // (keyframes very close: none in between; every keyframe of yours stays)
          }
        }
        result.push(Object.assign({}, frames[n - 1]));
        result.forEach(frame => { delete frame.ease; });   // even steps along the curve (an easing per piece would make it jerk)
        frames.splice(0, n, ...result);
        showToast(ui('editor.pathSmoothed', { count: frames.length }));
      });
    },
    /* ======== DRAW A PATH ======== */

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
      }).filter((frame, index, list) => index === 0 || frame.at > list[index - 1].at);   // never two keyframes at the same moment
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
    /** May the selected element get a path or a change of its animation now? (A toast says why not.) */
    canMove(element) {
      if (!element || !editorCanvas.scene || !editorCanvas.scene.contains(element)) { showToast(ui('editor.drawPathPick')); return false; }
      if (editorTools.group.length > 1) { showToast(ui('editor.recordOneElement')); return false; }
      return !editorLayers.refuses([element]);
    },
    /** ◯ ⌒ ∿ ∞: a ready way for the element (from where it is, CONFIG.editor.pathShapePx big), the same speed all the way. */
    pathShape(shape) {
      const element = editorCanvas.selected;
      if (!this.canMove(element)) return;
      if (editorTools.playStep >= 0 || this.playhead !== null) editorTools.stopPlaying();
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
      const element = editorCanvas.selected && group.includes(editorCanvas.selected) ? editorCanvas.selected : group[0];
      const shape = group.find(item => item !== element);
      if (!shape.matches('.shape')) { showToast(ui('editor.followNeedsShape')); return; }
      if (!editorCanvas.isFree(element)) { showToast(ui('editor.followNeedsFree')); return; }
      if (parseFloat(shape.style.rotate) || editorTools.refusesInTurnedGroup()) { if (parseFloat(shape.style.rotate)) showToast(ui('editor.followTurned')); return; }
      if (editorLayers.refuses([element])) return;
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
      if (editorTools.playStep >= 0 || this.playhead !== null) editorTools.stopPlaying();
      editorTools.group = [];
      editorTools.drawGroup();
      editorCanvas.selectElement(element);
      this.makePath(element, points, true, () => editorTools.shift(element, start.x - (own.left + own.width / 2), start.y - (own.top + own.height / 2)));   // its middle on the start of the outline
    },
    /** ⇄: the animation played backwards (a rise-in becomes a sink-out): the keyframes in the other order, each easing turned round. */
    reverseAnimation() {
      const element = editorCanvas.selected;
      if (!this.canMove(element)) return;
      const definitions = editor.animations(), name = element.getAttribute('data-animation');
      if (!name || !definitions[name]) return;
      const { repeat, alternate } = definitions[name];
      if (alternate && (repeat === 'infinite' || Number(repeat) % 2 === 0)) { showToast(ui('editor.reverseAlternate')); return; }   // there and back: backwards it is the same
      if (editorTools.playStep >= 0 || this.playhead !== null) editorTools.stopPlaying();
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
      if (editorLayers.refuses([element])) return;
      const own = element.getAttribute('data-morph'), theirs = target.getAttribute('data-morph');
      const has = (scene, morph) => !!(scene && morph && scene.querySelector('[data-morph="' + CSS.escape(morph) + '"]'));
      const ownChain = has(scenes[index - 1], own), theirChain = has(scenes[index + 2], theirs);
      let name = theirChain && !ownChain ? theirs : own || theirs;   // the target already glides on to the slide after: keep its name
      const renameChain = ownChain && theirChain && own !== theirs;   // both glide on: the target's way onwards takes this name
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
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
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
      window.addEventListener('pointerup', onUp);
    },
  };
