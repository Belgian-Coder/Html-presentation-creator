//@ Section 20b: editorMotion methods for Record, the easing window, motion path.
//@ inside: const editorMotion = { ... } (from 20b-motion-timeline)
//@ uses: editor, editorCanvas, showToast, editorTools, state, scenes, editorLayers, escapeHtml (from 17-editor-core-editor, 18-editor-canvas, 03c-interface, 19-tools-animations-2, 02-state, 20-editor-extras, 03-helpers)
//@ where: editor-only
    /* ======== RECORD ======== */

    /** Turns Record on or off (the editor shows it). */
    setRecording(on) {
      this.recording = !!on;
      if (editor.element) editor.element.classList.toggle('is-recording', this.recording);
    },
    /** The Record button: drags on the slide become keyframes at the playhead, or stop doing so. */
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
      if (editorLayers.refuses([element])) return;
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
        name = this.giveOwnAnimation(element, definitions, shared ? name : '', definition, ms);
        definition = definitions[name];
      }
      // keyframes in ms from the slide's start, every value filled in (a missing one would jump to its default)
      const delay = Math.max(0, Number(definition.delay) || 0), duration = Math.max(1, Number(definition.duration) || 800);
      const used = KEYFRAME_FIELDS.filter(key => key !== 'at' && (key in change || sortedKeyframes(definition).some(frame => frame[key] !== undefined && frame[key] !== '')));
      let keys = sortedKeyframes(definition).map(frame => Object.assign({}, frame, { time: delay + frame.at / 100 * duration }));
      const valueAt = (key, time) => this.keyValueAt(keys, key, time);
      keys.forEach(frame => used.forEach(key => { if (frame[key] === undefined || frame[key] === '') frame[key] = valueAt(key, frame.time); }));
      let target = keys.find(frame => Math.abs(frame.time - ms) < 20);
      if (!target) {
        target = { time: ms };
        keys.push(target);
      }
      if (current && 'rotate' in current && used.includes('rotate')) {   // (the slide shows an angle between -180 and 180: whole turns come from the keyframes)
        const expected = Number(valueAt('rotate', ms)) || 0;
        current = Object.assign({}, current, { rotate: current.rotate + 360 * Math.round((expected - current.rotate) / 360) });
      }
      // the values at that moment: as shown on the slide (with the animation's easing), else worked out from the keyframes
      used.forEach(key => { target[key] = current && definition.keyframes && key in current ? current[key] : (target[key] !== undefined && target[key] !== '' ? target[key] : valueAt(key, ms)); });
      Object.keys(change).forEach(key => { target[key] = Math.round((Number(target[key]) || 0) + change[key]); });
      Object.assign(definition, this.keyframesFromTimes(keys));
      editor.saveAnimations(definitions);
      editorCanvas.writeBack();
      editor.renderAll();
    },
    /** A recorded move's own animation for `element`: a copy of the shared one `sharedName` (or a new one of `ms`), named after the element; its speed, ease and rise-in go. Returns the name. */
    giveOwnAnimation(element, definitions, sharedName, definition, ms) {
      const base = animationName((sharedName || 'motion') + '-' + (editorTools.labelOf(element) || 'element')) || 'motion';
      let unique = base;
      for (let n = 2; hasOwn(definitions, unique); n++) unique = base + '-' + n;
      definitions[unique] = definition ? JSON.parse(JSON.stringify(definition))
        : { trigger: 'slide', duration: ms, delay: 0, easing: 'ease-in-out', repeat: 1, alternate: false, keyframes: [{ at: 0 }, { at: 100 }] };
      element.setAttribute('data-animation', unique);
      editorLayers.setSpeed(element, '');
      editorLayers.setEase(element, '');
      element.classList.remove('reveal');   // its own animation replaces the rise-in
      element.style.removeProperty('--order');
      if (!element.getAttribute('style')) element.removeAttribute('style');
      return unique;
    },
    /** The value of `key` at `time` (ms) among keyframes with times: in a straight line between the two around it, the nearest outside them, the default when none has it. */
    keyValueAt(keys, key, time) {
      const known = keys.filter(frame => frame[key] !== undefined && frame[key] !== '').map(frame => ({ time: frame.time, value: Number(frame[key]) }));
      if (!known.length) return KEYFRAME_DEFAULTS[key];
      if (time <= known[0].time) return known[0].value;
      for (let i = 1; i < known.length; i++) if (time <= known[i].time) return known[i - 1].value + (known[i].value - known[i - 1].value) * (time - known[i - 1].time) / Math.max(1, known[i].time - known[i - 1].time);
      return known[known.length - 1].value;
    },
    /** Keyframes with times in ms (sorted here) as an animation: { delay, duration, keyframes (at in %) }; two at the same moment keep the later one. */
    keyframesFromTimes(keys) {
      keys.sort((a, b) => a.time - b.time);
      const start = keys[0].time, end = keys[keys.length - 1].time, length = Math.max(1, end - start);
      const keyframes = keys.map(frame => {
        const copy = Object.assign({}, frame, { at: Math.round((frame.time - start) / length * 1000) / 10 });
        delete copy.time;
        return copy;
      });
      return { delay: Math.round(start), duration: Math.round(length), keyframes: keyframes.filter((frame, index, list) => index === list.length - 1 || list[index + 1].at !== frame.at) };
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
        else if (/^[zy]$/i.test(keyEvent.key)) this.closeEase();   // (Undo makes the slide anew: the window would write to the old one)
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
      const before = state.value;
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
      const onUp = upEvent => {
        window.removeEventListener('pointermove', onMove);
        ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, onUp));
        if (upEvent.type === 'pointercancel') { this.showEase(before); return; }   // (taken over by the browser: the curve goes back)
        if (values.join() !== start.join()) this.applyEase('cubic-bezier(' + values.join(', ') + ')');
      };
      window.addEventListener('pointermove', onMove);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, onUp));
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
      if (editorLayers.refuses([state.element])) { this.showEase(frames[state.index].ease || ''); return; }   // (the curve it has, not the one just dragged)
      if (value) frames[state.index].ease = value; else delete frames[state.index].ease;
      const element = this.changeOwn(ui('editor.historyEase'), [{ element: state.element, edit: own => { own.keyframes = frames; } }])[0];
      state.element = element;
      state.name = element.getAttribute('data-animation');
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
    /** A double click on the motion path: adds a point there, or removes the point clicked. */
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
