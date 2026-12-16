//@ Section 20d: editorTimeline, the animation panel along the bottom. (first part; continues in 20d-timeline-show, then 20d-editor-timeline-2)
//@ uses: editor, editorCanvas, escapeHtml, editorMotion, showToast, clamp, editorTools, CONFIG (from 17-editor-core-editor, 18-editor-canvas, 03-helpers, 20b-editor-motion, 03c-interface, 19-tools-animations-2, 01-config)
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
      runSafely('notes pane', () => editorNotesPane.light());   // (round 250: the notes of the click shown light up under the slide)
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
