//@ Section 20d: editorTimeline, the animation panel along the bottom. (first half; the rest is in 20d-editor-timeline-2)
//@ uses: editor, editorCanvas, escapeHtml, editorMotion, showToast, clamp, editorTools, CONFIG (from 17-editor-core, 18-editor-canvas, 03-helpers, 20b-editor-motion, 03c-interface, 19-tools-animations-2, 01-config)
//@ where: editor-only
  /* ===========================================================================
     20d. EDITOR TIMELINE: the animation panel along the bottom (the object editorTimeline)
     WHAT IT SHOWS   one row per element that appears or moves on this slide, for one
                     part of the slide at a time: "With the slide", "Click 1", "Click 2" …
                     (the buttons at the top). A bar runs from when it starts to when it
                     has finished; an animation of its own shows its keyframes (◆) on
                     the bar, and ▸ opens one line per property (opacity, X, Y, scale,
                     rotation, blur) with the keyframes that set it.
     DRAG            the bar: later or earlier (an animation of its own: its delay, in
                       steps of 10 ms; one that rises in with the slide: its order); it
                       pulls to the start and end of the other bars and to the playhead
                       (Alt: no pull, 1 ms steps). The left end: the start (the end
                       stays); the right end: how long it takes (an animation of its
                       own: its duration; otherwise its Speed). A ◆: that keyframe to
                       another moment (the first and last: the start and the end).
                       The ruler: the slide at that moment (the playhead).
     PROPERTIES      under ▸, "+ property" adds a line (e.g. rotation) to the animation,
                     at its normal value in every keyframe (then drag its dots in Graph);
                     × on a line takes that property out of all keyframes.
     COPY / PASTE    Ctrl+C copies the selected ◆ (their values and the time between
                     them); Ctrl+V puts them into the selected element's own animation
                     at the red line (or after its last keyframe). What the copied ◆ do
                     not set follows the animation there.
     EASING          right-click the line between two ◆ (or a ◆, or a bar): a list of
                     easings with their curves for that segment (with several ◆
                     selected: the segments that start at them; on a bar: all its
                     segments). "Ease ▾" at the top does the same for the selected ◆, or
                     else for the selected element's whole animation.
     CLICK           a name: select the element; the line between two ◆: how it
                       moves there (the easing window); a ◆: select it (Delete removes
                       it); double-click on a track: a keyframe there, with the values
                       the element shows at that moment.
     SEVERAL ◆       Shift+click adds one to the selection (or takes it out); a drag on
                     an empty part of the tracks draws a box that selects the ◆ in it.
                     Dragging one of them moves them all (each stays between its
                     neighbours that are not selected); Delete removes them all.
     GRAPH           "Graph" shows a property line as its curve: the value over time,
                     with the easing of each segment (an overshoot shows above the
                     line). Drag a dot up or down for its value, left or right for its
                     moment. ▸ (or Graph) opens the lines of the selected element.
     VIEW            Ctrl+wheel or − / + zoom, Fit shows the whole part; the top edge
                     changes the height; T (or View › Timeline) shows or hides it
                     (remembered in this browser).
     All changes are plain edits of the file (the ANIMATIONS block, --order, the speed),
     one undo step each, as in the Animations tab.
     =========================================================================== */

  const TIMELINE_KEY = 'presentation-editor.timeline';
  const TIMELINE_LANES = ['opacity', 'x', 'y', 'scale', 'rotate', 'blur', 'scaleX', 'scaleY', 'skew', 'brightness', 'hue'];

  const editorTimeline = {
    open: true,
    height: 230,
    section: 0,            // 0: with the slide; n: click n
    zoom: null,            // px per ms; null: the whole part fits
    expanded: new Set(),   // rows with their property lines open (paths)
    selectedKeys: new Set(),   // the selected ◆: 'path|index'
    graph: false,          // property lines as curves
    dragging: false,
    scale: null,           // { px, total, kind } of the last drawing

    /** Reads the remembered open state and height and connects the timeline's pointer, click, double-click, right-click, change and wheel events, once. */
    setUp() {
      const element = editor.element;
      // closed the first time (a basic user sees the slide, not a timeline); View › Timeline or T opens it, and that is remembered
      try { Object.assign(this, (({ open, height }) => ({ open: open === true, height: Number(height) || Math.round(clamp(window.innerHeight * .26, 150, 230)) }))(JSON.parse(localStorage.getItem(TIMELINE_KEY) || '{}'))); } catch (e) { /* defaults */ }
      const box = this.box();
      box.addEventListener('pointerdown', event => this.onPointerDown(event));
      box.addEventListener('click', event => this.onClick(event));
      box.addEventListener('dblclick', event => this.onDoubleClick(event));
      box.addEventListener('contextmenu', event => this.onContextMenu(event));
      box.addEventListener('change', event => this.onChange(event));
      box.querySelector('.timeline-body').addEventListener('wheel', event => this.onWheel(event), { passive: false });
      window.addEventListener('resize', () => { if (editor.isOpen()) this.apply(); });
      this.apply();
      element.classList.toggle('timeline-open', this.open);
    },
    /** The timeline box of the editor. */
    box() { return editor.element && editor.element.querySelector('.editor-timeline'); },
    /** Keeps the open state and height in this browser. */
    remember() { try { localStorage.setItem(TIMELINE_KEY, JSON.stringify({ open: this.open, height: this.height })); } catch (e) { /* not remembered */ } },
    /** Applies the height and open state to the editor (and the View button's pressed state). */
    apply() {
      this.height = clamp(this.height, 120, Math.max(120, Math.round(window.innerHeight * .6)));   // (remembered from a larger window: the slide keeps room)
      editor.element.style.setProperty('--timeline-height', this.height + 'px');
      editor.element.classList.toggle('timeline-open', this.open);
      const toggle = editor.element.querySelector('[data-action="view-timeline"]');
      if (toggle) toggle.setAttribute('aria-pressed', String(this.open));
    },
    /** Opens or closes the timeline (remembered); the slide gets the room. */
    toggle(open = !this.open) {
      this.open = open;
      this.remember();
      this.apply();
      this.render();
      requestAnimationFrame(() => { if (editorCanvas.stageElement) editorCanvas.fit(); });   // the slide gets the room
    },

    /* ======== DRAWING ======== */

    /** The rows of the shown part: { element, path, timing, definition, own, shared }. */
    rows() {
      const { slide, clicks } = editorTools.animatedElements();
      const steps = Array.from(clicks.keys()).sort((a, b) => a - b);
      if (this.section && !clicks.has(this.section)) this.section = 0;
      const kind = this.section ? 'click' : 'slide';
      const definitions = editor.animations();
      const list = (this.section ? clicks.get(this.section) : slide) || [];
      return { steps, kind, rows: list.map(element => {
        const name = element.getAttribute('data-animation');
        const definition = name && definitions[name] && typeof definitions[name] === 'object' ? definitions[name] : null;
        const shared = !!definition && editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length > 1;
        return { element, path: editorCanvas.pathOf(element).join('/'), timing: editorTools.timingOf(element, kind), definition, name, own: !!definition && !shared, shared };
      }) };
    },
    /** Draws the timeline: the scale, a row per animated element, its keyframes or curves, the playhead. */
    render() {
      const box = this.box();
      if (!box || !this.open || this.dragging) return;
      const hadKeyboard = box.contains(document.activeElement) && !document.activeElement.matches('input');   // (a button it draws again would drop it to the page: Delete would reach the slide)
      // 2: selected ◆ belong to the keyframes as they were picked: anything else changed them (another slide, undo, Record …): none selected
      if (this.selectedKeys.size && this.selectionStamp !== this.stamp()) this.selectedKeys.clear();
      const body = box.querySelector('.timeline-body');
      const sections = box.querySelector('.timeline-sections');
      if (!editorCanvas.scene) { body.innerHTML = ''; sections.innerHTML = ''; return; }
      editorTools.makeTimingProbe();   // the timings the slide's CSS gives (as the Animations tab)
      const { steps, kind, rows } = this.rows();
      sections.innerHTML = [0].concat(steps).map(step => '<button data-tl="section" data-section="' + step + '"' + (step === this.section ? ' class="is-current"' : '') + '>' +
        escapeHtml(step ? ui('editor.onClick', { number: step }) : ui('editor.withSlide')) + '</button>').join('');
      if (!rows.length) { body.innerHTML = emptyState('animations', 'editor.emptyAnimTitle', 'editor.tlEmpty'); this.scale = null; return; }
      const end = row => row.timing.start + (row.timing.length === Infinity ? 1500 : row.timing.length);
      const total = Math.max(1000, ...rows.map(end)) * 1.15 + 200;
      const label = CONFIG.editor.timelineLabelPx;
      const fit = Math.max(.01, (body.clientWidth - label - 28) / total);   // (room for a scrollbar: Fit never scrolls sideways)
      const px = this.zoom || fit;
      this.scale = { px, total, kind, fit };
      const x = ms => (ms * px).toFixed(1);
      const width = Math.ceil(total * px);
      // the ruler: a label every ~80 px
      const step = this.rulerStep(px);
      let ticks = '';
      for (let ms = 0; ms <= total; ms += step) ticks += '<span style="left:' + x(ms) + 'px">' + this.tickLabel(ms, step) + '</span>';
      const now = editorMotion.playhead !== null ? editorMotion.playhead : this.liveMs;   // (the red line: where it was put, or where the playing slide is)
      const playhead = kind === 'slide' && now !== null && now !== undefined ? '<div class="tl-playhead" style="left:' + (label + now * px).toFixed(1) + 'px" data-time="' + (now / 1000).toFixed(2) + ' s"></div>' : '';
      let html = '<div class="tl-grid" style="--tl-label:' + label + 'px; --tl-major:' + (step * px).toFixed(2) + 'px; --tl-minor:' + (step * px / 5).toFixed(2) + 'px; width:' + (label + width) + 'px">' +
        '<div class="tl-ruler-row"><div class="tl-label tl-corner">' + escapeHtml(ui('editor.tlRulerNote')) + '</div><div class="tl-ruler' + (kind === 'slide' ? '' : ' is-off') + '" style="width:' + width + 'px" title="' + escapeHtml(ui(kind === 'slide' ? 'editor.rulerTooltip' : 'editor.tlRulerClick')) + '">' + ticks + '</div></div>';
      html += rows.map(row => this.rowHtml(row, { kind, total, px, width, x })).join('');
      html += playhead + '</div>';
      const scroll = { left: body.scrollLeft, top: body.scrollTop };
      body.innerHTML = html;
      body.scrollLeft = scroll.left;
      body.scrollTop = scroll.top;
      if (hadKeyboard && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
      box.querySelector('[data-tl="zoom-fit"]').classList.toggle('is-current', !this.zoom);
      box.querySelector('[data-tl="graph"]').classList.toggle('is-current', this.graph);
      box.querySelector('[data-tl="graph"]').setAttribute('aria-pressed', String(this.graph));
      this.showTime(editorMotion.playhead !== null ? editorMotion.playhead : this.liveMs || 0);
    },
    /** The ruler's step (ms) at `px` pixels a millisecond: a label every 70 px or more. */
    rulerStep(px) { return [20, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000].find(candidate => candidate * px >= 70) || 10000; },
    /** The ruler's label at `ms`: seconds from 1 s on (or when the step is a second or more), else milliseconds. */
    tickLabel(ms, step) { return ms >= 1000 || step >= 1000 ? +(ms / 1000).toFixed(2) + ' s' : ms + ' ms'; },
    /** One element's row of the timeline (its bar, keyframes and handles), and its lanes when it is unfolded. */
    rowHtml(row, { kind, total, px, width, x }) {
      const { element, path, timing, definition, own } = row;
      const selected = element === editorCanvas.selected;
      const frames = definition ? sortedKeyframes(definition) : [];
      const duration = definition ? Math.max(1, Number(definition.duration) || 800) : 0;
      const keyAt = frame => timing.start + frame.at / 100 * duration;
      const what = this.whatDragDoes(row);
      const loop = timing.length === Infinity;
      const barWidth = Math.max(6, (loop ? total - timing.start : timing.length) * px);
      const handles = (what.start ? '<span class="tl-handle is-start" data-tl="start" title="' + escapeHtml(ui('editor.tlStartTooltip')) + '"></span>' : '') +
        (what.end && !loop ? '<span class="tl-handle is-end" data-tl="end" title="' + escapeHtml(ui('editor.tlEndTooltip')) + '"></span>' : '');
      let keys = '';
      if (definition) frames.forEach((frame, index) => {
        if (index < frames.length - 1) keys += '<span class="tl-seg' + (frame.ease ? ' is-eased' : '') + '" data-tl="seg" data-index="' + index + '" style="left:' + x(keyAt(frame)) + 'px; width:' + Math.max(2, (keyAt(frames[index + 1]) - keyAt(frame)) * px).toFixed(1) + 'px" title="' + escapeHtml(ui('editor.segmentTooltip', { ease: editorMotion.easeLabel(frame.ease || '') })) + '"></span>';
        keys += this.keyHtml(path, index, x(keyAt(frame)), Math.round(keyAt(frame)), !own);
      });
      const twist = definition && frames.length ? '<button class="tl-twist" data-tl="expand" aria-expanded="' + this.expanded.has(path) + '" title="' + escapeHtml(ui('editor.tlExpand')) + '">' + (this.expanded.has(path) ? '▾' : '▸') + '</button>' : '<span class="tl-twist"></span>';
      const stepField = kind === 'click' && !definition ? '<input class="tl-step" type="number" min="1" max="40" data-tl-step data-path="' + path + '" value="' + (revealStepOf(element) || playStepOf(element)) + '"' + ' title="' + escapeHtml(ui('editor.clickNumber')) + '">' : '';
      let html = '<div class="tl-row' + (selected ? ' is-selected' : '') + '" data-path="' + path + '" data-kind="' + editorMotion.kindOf(element) + '">' +
        '<div class="tl-label">' + twist + '<button class="tl-name" data-tl="select" title="' + escapeHtml(editorTools.actionOf(element)) + '">' + uiIcon(editorTools.iconOf(element)) + '<span>' + escapeHtml(this.nameOf(element)) + '</span></button>' + stepField + '</div>' +
        '<div class="tl-track" style="width:' + width + 'px" title="' + escapeHtml(ui('editor.timing', { start: Math.round(timing.start), length: loop ? '∞' : Math.round(timing.length) }) + ' · ' + ui(what.note)) + '">' +
          '<div class="tl-bar' + (loop ? ' is-loop' : '') + (what.bar ? '' : ' is-fixed') + (definition ? ' has-keys' : '') + '" data-tl="bar" style="left:' + x(timing.start) + 'px; width:' + barWidth.toFixed(1) + 'px"><span class="tl-bar-text">' + escapeHtml(editorTools.actionOf(element)) + '</span>' + handles + '</div>' + keys +
        '</div></div>';
      if (this.expanded.has(path) && definition) {
        TIMELINE_LANES.filter(lane => frames.some(frame => frame[lane] !== undefined && frame[lane] !== '')).forEach(lane => {
          const laneName = escapeHtml(ui('editor.key' + lane.replace(/^./, c => c.toUpperCase())));
          if (this.graph) { html += this.graphLaneHtml(row, lane, laneName, frames, keyAt, width, px); return; }
          let laneKeys = '';
          frames.forEach((frame, index) => { if (frame[lane] !== undefined && frame[lane] !== '') laneKeys += this.keyHtml(path, index, x(keyAt(frame)), Math.round(keyAt(frame)), !own, lane + ' ' + frame[lane]); });
          html += '<div class="tl-row tl-lane" data-path="' + path + '"><div class="tl-label"><span class="tl-twist"></span><span class="tl-lane-name">' + laneName + '</span>' + this.laneRemoveHtml(row, lane) + '</div>' +
            '<div class="tl-track" style="width:' + width + 'px">' + laneKeys + '</div></div>';
        });
        html += this.addLaneHtml(row, frames, width);
      }
      return html;
    },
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
      editor.nextLabel = ui(add ? 'editor.tlHistoryLaneAdd' : 'editor.tlHistoryLaneRemove');
      editor.record();
      editor.nextLabel = null;
      frames.forEach(frame => { if (add) frame[lane] = KEYFRAME_DEFAULTS[lane]; else delete frame[lane]; });
      definition.keyframes = frames;
      editor.saveAnimations(definitions);
      this.expanded.add(row.path);
      this.selectedKeys.clear();
      editor.changed(editor.selected);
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
      const css = EASINGS[definition.easing] || EASINGS['ease-out'];
      const token = css.match(/^var\((--[\w-]+)\)$/);
      return token ? getComputedStyle(root).getPropertyValue(token[1]).trim() || 'ease-out' : css;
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
