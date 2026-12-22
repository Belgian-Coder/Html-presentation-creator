//@ Section 20d: editorTimeline methods for the time display, key rows and graph lanes.
//@ inside: const editorTimeline = { ... } (from 20d-editor-timeline)
//@ uses: editor, editorCanvas, escapeHtml, editorMotion, showToast, editorTools, CONFIG, ui, countUpText, animationEasing, KEYFRAME_DEFAULTS, segmentEasing, sortedKeyframes, easingFunction, TIMELINE_LANES (from 17-editor-core-editor, 18-editor-canvas-fx, 03-helpers, 20b-editor-motion, 03c-interface, 19-tools-animations-2, 01-config, 04-texts, 05c-count-ups, 07-components-motion, 20d-editor-timeline)
//@ where: editor-only
    /** The time next to Play: where the red line is. */
    showTime(ms) {
      const output = this.box() && this.box().querySelector('.tl-time');
      if (output) output.textContent = (ms / 1000).toFixed(2) + ' s';
    },
    /** While the slide plays on the canvas: the red line glides along the ruler with the time (paused: it waits) and leaves at
        the end of the part. A line the ruler put there (a scrub) is left alone. */
    followPlay() {
      cancelAnimationFrame(this.playFrame);
      this.liveMs = null;
      if (editorMotion.playhead !== null) return;
      let last = performance.now(), ms = 0;
      const tick = time => {
        const playing = editorTools.playStep >= 0 && editorMotion.playhead === null && (!this.scale || ms < this.scale.total);
        if (!editorTools.paused) ms += time - last;
        last = time;
        this.liveMs = playing ? ms : null;
        const box = this.box(), grid = box && box.querySelector('.tl-grid');
        let line = grid && grid.querySelector('.tl-playhead');
        if (playing && grid && this.scale && this.scale.kind === 'slide') {
          if (!line) { grid.insertAdjacentHTML('beforeend', '<div class="tl-playhead"></div>'); line = grid.lastElementChild; }
          line.style.left = (CONFIG.editor.timelineLabelPx + ms * this.scale.px).toFixed(1) + 'px';
          line.dataset.time = (ms / 1000).toFixed(2) + ' s';
          this.showTime(ms);
        } else if (!playing) {
          if (line && editorMotion.playhead === null) line.remove();
          this.showTime(editorMotion.playhead !== null ? editorMotion.playhead : 0);
        }
        if (playing) this.playFrame = requestAnimationFrame(tick);
      };
      this.playFrame = requestAnimationFrame(tick);
    },
    /** Its name as the slide shows it at the end (a number that counts up: its final value, also while the slide is paused). */
    nameOf(element) {
      if (!element.querySelector('.count-up')) return editorTools.labelOf(element);
      const copy = element.cloneNode(true);
      copy.querySelectorAll('.count-up').forEach(number => { number.textContent = number.dataset.to ? countUpText(number, parseFloat(number.dataset.to)) : number.textContent; });
      return editorTools.labelOf(copy);
    },
    /** A keyframe ◆ on a row: at `left`, its time and value in the tooltip; `fixed`: it cannot be dragged. */
    keyHtml(path, index, left, ms, fixed, value) {
      const selected = this.selectedKeys.has(path + '|' + index);
      return '<span class="tl-key' + (selected ? ' is-selected' : '') + (fixed ? ' is-fixed' : '') + '" data-tl="key" data-path="' + path + '" data-index="' + index + '" style="left:' + left + 'px" title="' + escapeHtml((value ? value + ' · ' : '') + ui('editor.tlKeyTooltip', { time: ms })) + '"></span>';
    },
    /** A property line as a curve: its value at each keyframe (a dot) and in between (with each segment's easing). */
    graphLaneHtml(row, lane, laneName, frames, keyAt, width, px) {
      const values = frames.map(frame => this.valueOf(frame, lane));
      const { low, high } = this.rangeOf(lane, values);
      const shownLow = Math.min(...values), shownHigh = Math.max(...values);   // the label says what the keyframes hold
      const height = CONFIG.editor.timelineGraphPx, pad = 7;
      const y = value => (pad + (1 - (value - low) / (high - low)) * (height - 2 * pad)).toFixed(1);
      const points = [];
      frames.forEach((frame, index) => {
        if (index === frames.length - 1) return;
        const ease = easingFunction(this.easeCss(frame, row.definition));
        for (let step = 0; step <= 24; step++) {
          const t = step / 24, time = keyAt(frame) + (keyAt(frames[index + 1]) - keyAt(frame)) * t;
          points.push((time * px).toFixed(1) + ',' + y(values[index] + (values[index + 1] - values[index]) * ease(t)));
        }
      });
      const dots = frames.map((frame, index) => '<span class="tl-dot' + (this.selectedKeys.has(row.path + '|' + index) ? ' is-selected' : '') + (row.own ? '' : ' is-fixed') + '" data-tl="dot" data-path="' + row.path + '" data-index="' + index + '" data-lane="' + lane + '" style="left:' + (keyAt(frame) * px).toFixed(1) + 'px; top:' + y(values[index]) + 'px" title="' + escapeHtml(lane + ' ' + values[index] + ' · ' + ui('editor.tlKeyTooltip', { time: Math.round(keyAt(frame)) })) + '"></span>').join('');
      return '<div class="tl-row tl-lane is-graph" data-path="' + row.path + '"><div class="tl-label"><span class="tl-twist"></span><span class="tl-lane-name">' + laneName +
        ' <small>' + this.format(lane, shownLow) + ' – ' + this.format(lane, shownHigh) + '</small></span>' + this.laneRemoveHtml(row, lane) + '</div>' +
        '<div class="tl-track" style="width:' + width + 'px; height:' + height + 'px" data-low="' + low + '" data-high="' + high + '">' +
        '<svg class="tl-curve" width="' + width + '" height="' + height + '" aria-hidden="true"><polyline points="' + points.join(' ') + '"/></svg>' + dots + '</div></div>';
    },
    /* ---- Property lines ---- */
    laneRemoveHtml(row, lane) {
      return row.own ? '<button class="tl-lane-remove" data-tl="lane-remove" data-lane="' + lane + '" title="' + escapeHtml(ui('editor.tlLaneRemove')) + '" aria-label="' + escapeHtml(ui('editor.tlLaneRemove')) + '">×</button>' : '';
    },
    /** "+ property": the properties the animation does not use yet. */
    addLaneHtml(row, frames, width) {
      if (!row.own) return '';
      const missing = TIMELINE_LANES.filter(lane => !frames.some(frame => frame[lane] !== undefined && frame[lane] !== ''));
      if (!missing.length) return '';
      return '<div class="tl-row tl-lane tl-add-lane" data-path="' + row.path + '"><div class="tl-label"><span class="tl-twist"></span><select data-tl-add-lane data-path="' + row.path + '" aria-label="' + escapeHtml(ui('editor.tlLaneAdd')) + '">' +
        '<option value="">' + escapeHtml(ui('editor.tlLaneAdd')) + '</option>' + missing.map(lane => '<option value="' + lane + '">' + escapeHtml(ui('editor.key' + lane.replace(/^./, c => c.toUpperCase()))) + '</option>').join('') + '</select></div>' +
        '<div class="tl-track" style="width:' + width + 'px"></div></div>';
    },
    /** A property in every keyframe at its normal value (added), or out of all of them (removed): one undo step. */
    setLane(row, lane, add) {
      const definitions = editor.animations();
      const definition = definitions[row.name];
      if (!definition || !TIMELINE_LANES.includes(lane)) return;
      const frames = sortedKeyframes(definition);
      if (!add && TIMELINE_LANES.filter(other => other !== lane && frames.some(frame => frame[other] !== undefined && frame[other] !== '')).length === 0) { showToast(ui('editor.tlLaneLast')); return; }
      const element = this.elementAt(row.path);
      if (!element || editorLayers.refuses([element])) { this.render(); return; }
      frames.forEach(frame => { if (add) frame[lane] = KEYFRAME_DEFAULTS[lane]; else delete frame[lane]; });
      editorMotion.changeOwn(ui(add ? 'editor.tlHistoryLaneAdd' : 'editor.tlHistoryLaneRemove'), [{ element, edit: own => { own.keyframes = frames; } }]);
      this.expanded.add(row.path);
      this.selectedKeys.clear();
      editor.renderAll();
    },

    /* ---- Copy and paste of keyframes ---- */
    /** Ctrl+C: the selected ◆ of one row, with their values and the time between them. */
    copyKeys() {
      const set = this.selectedSets()[0];
      if (!set || !set.picked.length) { showToast(ui('editor.tlCopyNothing')); return; }
      const first = set.times[set.picked[0]];
      this.keyClipboard = set.picked.map(index => {
        const values = {};
        TIMELINE_LANES.forEach(lane => { if (set.frames[index][lane] !== undefined && set.frames[index][lane] !== '') values[lane] = Number(set.frames[index][lane]); });
        if (set.frames[index].ease) values.ease = set.frames[index].ease;
        return { dt: set.times[index] - first, values };
      });
      showToast(ui('editor.tlCopied', { count: this.keyClipboard.length }));
    },
    /** Ctrl+V: the copied ◆ into the selected element's own animation, at the red line (or after its last keyframe). */
    pasteKeys() {
      const clip = this.keyClipboard;
      const element = editorCanvas.selected;
      const name = element && element.getAttribute('data-animation');
      const definition = name && editor.animations()[name];
      if (!clip || !clip.length) { showToast(ui('editor.tlPasteNothing')); return; }
      const shared = definition && editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length > 1;
      if (!definition || shared) { showToast(ui(shared ? 'editor.tlShared' : 'editor.tlKeyNeedsOwn')); return; }
      if (editorLayers.refuses([element])) return;
      const frames = sortedKeyframes(definition), duration = Math.max(1, Number(definition.duration) || 800), delay = Math.max(0, Number(definition.delay) || 0);
      const times = frames.map(frame => delay + frame.at / 100 * duration);
      const base = this.section === 0 && editorMotion.playhead !== null && definition.trigger !== 'click' ? editorMotion.playhead : times[times.length - 1] + 100;
      const used = TIMELINE_LANES.filter(lane => frames.some(frame => frame[lane] !== undefined && frame[lane] !== '') || clip.some(key => lane in key.values));
      // the value of a property at a moment, from the animation as it is (between its keyframes: in a straight line)
      const valueAt = (lane, time) => {
        if (!frames.some(frame => frame[lane] !== undefined && frame[lane] !== '')) return KEYFRAME_DEFAULTS[lane];
        const known = frames.map((frame, i) => ({ time: times[i], value: this.valueOf(frame, lane) }));   // a keyframe that leaves it blank has the default there (as the CSS plays it)
        if (time <= known[0].time) return known[0].value;
        for (let i = 1; i < known.length; i++) if (time <= known[i].time) return known[i - 1].value + (known[i].value - known[i - 1].value) * (time - known[i - 1].time) / Math.max(1, known[i].time - known[i - 1].time);
        return known[known.length - 1].value;
      };
      const added = clip.map(key => {
        const time = Math.max(0, base + key.dt), frame = {};
        used.forEach(lane => { frame[lane] = lane in key.values ? key.values[lane] : Math.round(valueAt(lane, time) * 1000) / 1000; });
        if (key.values.ease) frame.ease = key.values.ease;
        return { frame, time };
      });
      // a pasted ◆ on the moment of an existing one replaces it
      added.forEach(({ frame, time }) => {
        const same = times.findIndex(other => Math.abs(other - time) < 5);
        if (same >= 0) { frames.splice(same, 1); times.splice(same, 1); }
        frames.push(frame);
        times.push(time);
      });
      frames.forEach(frame => used.forEach(lane => { if (frame[lane] === undefined || frame[lane] === '') frame[lane] = KEYFRAME_DEFAULTS[lane]; }));   // every keyframe sets every property it uses
      const row = { name, path: editorCanvas.pathOf(element).join('/') };
      this.selectedKeys.clear();
      this.writeFrames([{ row, frames, times }], 'editor.tlHistoryPaste');
      showToast(ui('editor.tlPasted', { count: added.length }));
    },

    /** A keyframe's value of a property (as the CSS makes it: one it does not set has the default there). */
    valueOf(frame, lane) { return frame[lane] !== undefined && frame[lane] !== '' && Number.isFinite(Number(frame[lane])) ? Number(frame[lane]) : KEYFRAME_DEFAULTS[lane]; },
    /** The low and high value a curve lane shows for `values`, with some room above and below. */
    rangeOf(lane, values) {
      let low = Math.min(...values), high = Math.max(...values);
      if (lane === 'opacity') { low = Math.min(low, 0); high = Math.max(high, 1); }
      const span = high - low || (['opacity', 'scale', 'scaleX', 'scaleY', 'brightness'].includes(lane) ? 1 : 100);
      return { low: low - span * .15, high: high + span * .15 };
    },
    /** A lane's value as text: two decimals for opacity and scales, whole numbers for the rest. */
    format(lane, value) { return ['opacity', 'scale', 'scaleX', 'scaleY', 'brightness'].includes(lane) ? (Math.round(value * 100) / 100).toString() : Math.round(value).toString(); },
    /** The easing of the segment that starts at this keyframe, as CSS (its own, else the animation's). */
    easeCss(frame, definition) {
      const own = segmentEasing(frame.ease);
      if (own) return own;
      return animationEasing(definition.easing);
    },
    /** What dragging this row's bar and its ends changes. */
    whatDragDoes(row) {
      if (row.shared) return { note: 'editor.tlShared' };
      if (row.own) return { bar: 'delay', start: 'start', end: 'duration', note: 'editor.tlOwnNote' };
      if (row.definition) return { note: 'editor.tlShared' };
      if (row.element.matches(':is(video, audio)[data-play-step]')) return { note: 'editor.tlFixedNote' };
      if (this.section === 0) return { bar: 'order', start: 'order', end: 'speed', note: 'editor.tlOrderNote' };
      return { end: 'speed', note: 'editor.tlClickNote' };
    },
    /** The timeline row of the element at `path`. */
    rowOf(path) { return this.rows().rows.find(row => row.path === path); },
    /** The element at the path "1/0/2" of the slide. */
    elementAt(path) { return editorCanvas.elementAtPath(String(path).split('/').filter(Boolean).map(Number)); },

    /* ======== POINTER ======== */

    /** A press on the timeline: resize it, scrub the ruler, drag a dot, a keyframe, a bar or a range of keyframes. */
    onPointerDown(event) {
      if (event.button !== 0) return;
      const target = event.target;
      if (target.closest('.timeline-resize')) { this.startResize(event); return; }
      const ruler = target.closest('.tl-ruler:not(.is-off)');
      if (ruler) { event.preventDefault(); this.startScrub(event, ruler); return; }
      const dot = target.closest('.tl-dot');
      if (dot && !dot.classList.contains('is-fixed')) { event.preventDefault(); this.startDotDrag(event, dot); return; }
      const key = target.closest('.tl-key');
      if (key && !key.classList.contains('is-fixed')) { event.preventDefault(); this.startKeyDrag(event, key); return; }
      if (target.matches('.tl-track, .tl-grid, .tl-curve, .tl-curve *') && !target.closest('.tl-label')) { event.preventDefault(); this.startBoxSelect(event); return; }
      const part = target.closest('[data-tl="start"], [data-tl="end"], [data-tl="seg"], .tl-bar:not(.is-fixed)');
      if (part) { event.preventDefault(); this.startBarDrag(event, part); }
    },
    /** A click on a timeline button: select, expand, section, graph, zoom, play, stop, close, key here, easing, remove a lane. */
    onClick(event) {
      const button = event.target.closest('[data-tl]');
      if (!button) return;
      const action = button.dataset.tl;
      const row = button.closest('.tl-row');
      if (action === 'select' && row) {
        const element = this.elementAt(row.dataset.path);
        if (element) editorCanvas.selectElement(element);
      } else if (action === 'expand' && row) {
        if (this.expanded.has(row.dataset.path)) this.expanded.delete(row.dataset.path); else this.expanded.add(row.dataset.path);
        this.render();
      } else if (action === 'section') { this.section = Number(button.dataset.section) || 0; this.selectedKeys.clear(); this.render(); }
      else if (action === 'graph') {
        this.graph = !this.graph;
        const element = editorCanvas.selected;   // the selected element's lines open with it
        if (this.graph && element && element.hasAttribute('data-animation')) this.expanded.add(editorCanvas.pathOf(element).join('/'));
        this.render();
      }
      else if (action === 'zoom-in' || action === 'zoom-out') this.zoomBy(action === 'zoom-in' ? 1.5 : 1 / 1.5);
      else if (action === 'zoom-fit') { this.zoom = null; this.render(); }
      else if (action === 'play') { if (editorTools.playStep >= 0 && editorMotion.playhead === null) editorTools.togglePause(); else editorTools.playSlide(); }   // playing: Pause / Resume (the red line was put by hand: play from the start)
      else if (action === 'stop') editorTools.stopPlaying();
      else if (action === 'close') this.toggle(false);
      else if (action === 'key-here') this.addKeyAtPlayhead();
      else if (action === 'ease') this.easeButton(button);
      else if (action === 'lane-remove' && row) { const target = this.rowOf(row.dataset.path); if (target && target.own) this.setLane(target, button.dataset.lane, false); }
    },
    /** A double click on an element's track: a new keyframe there with the values it has at that moment. */
    onDoubleClick(event) {
      const track = event.target.closest('.tl-row:not(.tl-lane) .tl-track');
      if (!track || !this.scale || this.scale.kind !== 'slide' || event.target.closest('.tl-key')) return;
      const row = this.rowOf(track.closest('.tl-row').dataset.path);
      if (!row || !row.own) { showToast(ui('editor.tlKeyNeedsOwn')); return; }
      const ms = Math.max(1, Math.round((event.clientX - track.getBoundingClientRect().left) / this.scale.px / 10) * 10);
      editorMotion.scrubTo(ms, true);   // the values it shows at that moment
      editorMotion.addKey(row.element, ms, {}, editorMotion.shownValues(row.element));
    },
    /* ---- Easing presets ---- */
