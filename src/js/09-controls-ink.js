//@ Section 9: pen and highlighter while presenting (ink), setUpPointerTools and full screen (second half of the controls bar and input).
//@ uses: scenes, stage, clamp, openIdb, idbRun, askToConfirm, printSlides, isTouchScreen
//@ where: shared
  /* ---- Pen and highlighter while presenting (D, H; X wipes the slide; Esc stops drawing) ----
     Lines drawn on the slide with the mouse, a pen or a finger, as in PowerPoint's slide show. They belong to the slide
     and the click they were drawn on (back there: they are there again; a click before it hides them). The presenting window
     keeps them in this browser (IndexedDB `<deck id>-deck-ink`, one record per slide name), so a reload keeps them until
     More › Clear all drawings. Both windows show them (the 'ink' message: the lines of one slide). They are not in the file
     unless the editor's Keep drawings in the file writes them there (an `svg.ink-kept[data-ink]` layer in the slide).
     On a black or white screen (B, W) the pen draws on the slide's board instead (round 241: a blackboard or whiteboard above the blank,
     `.stage.is-board`): those lines carry `board: true`, are kept and sent with the slide's, show only on the blank screen, and never go into the file or a print. */
  const INK_KINDS = ['pen', 'highlighter'];
  const INK_MAX_POINTS = 4000;   // per line (a very long scribble stops growing)
  const INK_PEN_REST_MS = 1500;   // after the pen was on the glass this long ago, a finger draws again (a palm rests there while writing)

  /** The drawn lines of a message or of this browser's store, checked: only lines of the two kinds, points on the slide, a click step, and `board` for a line of the black or white screen. */
  function inkLines(list) {
    return (Array.isArray(list) ? list : []).filter(line => line && INK_KINDS.includes(line.kind) && Array.isArray(line.points))
      .map(line => Object.assign({ kind: line.kind, step: Math.max(0, Math.round(Number(line.step)) || 0),
        points: line.points.slice(0, INK_MAX_POINTS).filter(point => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]))
          .map(([x, y]) => [clamp(x, 0, CONFIG.stage.width), clamp(y, 0, CONFIG.stage.height)]) }, line.board === true ? { board: true } : {}));
  }
  /** The lines that show: on the board (a black or white screen) its own lines, at every click; on the slide its lines up to this click. */
  function inkShown(lines, onBoard, step) {
    return (lines || []).filter(line => onBoard ? line.board === true : line.board !== true && line.step <= step);
  }
  /** True when a pointer event belongs to the line: the pointer drawing it, else a first finger, mouse or pen (no second finger, no palm while the pen writes). */
  function inkTakes(event, drawingPointer, penAt) {
    if (drawingPointer !== null) return event.pointerId === drawingPointer;
    return event.isPrimary !== false && !(event.button > 0) && !(event.pointerType === 'touch' && event.timeStamp - penAt < INK_PEN_REST_MS);
  }
  /** The SVG path of one drawn line: "M x y L x y …" (one point: a line of no length, so its round end shows as a dot). */
  function inkPathData(points) {
    if (!points.length) return '';
    return 'M' + points[0].join(' ') + (points.length > 1 ? points.slice(1).map(point => ' L' + point.join(' ')).join('') : ' l0 0');
  }
  /** Drawn lines as SVG paths, each with the class of its kind. */
  function inkPathsHtml(lines) { return lines.map(line => '<path class="ink-' + line.kind + '" d="' + inkPathData(line.points) + '"/>').join(''); }
  /** A slide's drawn lines as one SVG layer over the slide (`attributes`: its class and marks). */
  function inkSvgHtml(lines, attributes) {
    return '<svg ' + attributes + ' viewBox="0 0 ' + CONFIG.stage.width + ' ' + CONFIG.stage.height + '" aria-hidden="true">' + inkPathsHtml(lines) + '</svg>';
  }

  const ink = {
    mode: '',               // 'pen', 'highlighter' or '' (not drawing)
    strokes: new Map(),     // slide index -> [{ kind, step, points: [[x, y], …] }] in stage pixels
    layer: null,
    drawing: null,          // the line being drawn now
    drawnOn: -1,            // the slide it is drawn on (a slide that starts again has no index for a moment)
    pointer: null,          // the pointer id that draws it (a second finger or a palm is left out)
    penAt: -Infinity,       // when a pen last touched (event time): fingers wait a moment after it
    sending: new Set(),     // the slides whose lines go to the other window in a moment
    db: null,               // the promise of this browser's store (null: not opened yet)

    /** Makes the pen layer over the slide and its pointer events, and brings back the lines kept in this browser. */
    setUp() {
      const layer = this.layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      layer.setAttribute('class', 'ink-layer');
      layer.setAttribute('viewBox', '0 0 ' + CONFIG.stage.width + ' ' + CONFIG.stage.height);
      layer.setAttribute('aria-hidden', 'true');
      stage.appendChild(layer);
      layer.addEventListener('pointerdown', event => this.start(event));
      layer.addEventListener('pointermove', event => this.move(event));
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => layer.addEventListener(type, event => this.end(event)));
      this.restore();
    },
    /** D / H or the ✎ button: that tool on, or off again. The zoom ends, in both windows (lines go where the slide is). */
    toggle(mode) {
      this.end();   // (a line still being drawn ends with its tool)
      this.mode = this.mode === mode ? '' : mode;
      if (this.mode && pointerTools.zoom) { pointerTools.zoom = false; pointerTools.changed(true); }
      this.render();
      if (!this.mode) announce(ui('toast.inkOff'), true);   // (round 271: a screen reader hears "Drawing off" also when the chip shows no message)
      const highlighter = this.mode === 'pen' && isTouchScreen() ? { label: ui('keys.highlighter'), run: () => this.toggle('highlighter') } : null;   // (a finger has no H key)
      if (this.chipShows()) return;   // (the presenter view's chip says it, over the slide)
      if (this.mode) this.modeToast = presenterHint(ui(this.mode === 'pen' ? 'toast.penOn' : 'toast.highlighterOn'), highlighter);
      else this.offToast();
    },
    /** True in the presenter view's own window with a keyboard: its chip over the slide names the drawing tool, so no message is shown (a finger keeps the message: its Highlighter and Wipe buttons). */
    chipShows() { return !!presenter.panel && !sync.isAudience && !isTouchScreen(); },
    /** "Drawing off", with a Wipe button when this slide has lines (a finger has no X key). */
    offToast() {
      presenterHint(ui('toast.inkOff'), this.shown().length ? { label: ui('toast.inkWipeAction'), run: () => this.wipe() } : null);
    },
    /** Esc: drawing stops (the lines stay). True when it was on. */
    stop() {
      if (!this.mode) return false;
      this.mode = '';
      this.end();
      this.render();
      announce(ui('toast.inkOff'), true);
      if (this.shown().length && !this.chipShows()) this.offToast();   // (Esc says it only when lines are on the slide, with their Wipe button: with nothing drawn the pen button already shows it, and the toast would sit on the notes while sheets close)
      else if (!this.chipShows()) dropToast(this.modeToast);   // (the "Pen: draw..." message goes with the pen; another message stays)
      return true;
    },
    /** X: the lines on this slide go (on a black or white screen: the lines of its board). */
    wipe() {
      const lines = this.strokes.get(state.currentIndex) || [], board = isBlank(), left = lines.filter(line => (line.board === true) !== board);
      if (left.length === lines.length) return;
      if (left.length) this.strokes.set(state.currentIndex, left); else this.strokes.delete(state.currentIndex);
      this.render();
      this.send();
      this.keep(state.currentIndex);
      presenterHint(ui('toast.inkWiped'));
    },
    /** True when some slide has lines. */
    any() { return this.strokes.size > 0; },
    /** True when some slide has lines of its own (not only its board's): Save drawings as a PDF prints those. */
    anyOnSlides() { return Array.from(this.strokes.keys()).some(index => this.slideLines(index).length > 0); },
    /** The lines of the slide on screen that its click shows (a line drawn on a later click waits for it). */
    shown() { return inkShown(this.strokes.get(state.currentIndex), isBlank(), state.step); },
    /** The slide's own lines of slide `index`, without its board's (Keep drawings in the file, the print). */
    slideLines(index) { return (this.strokes.get(index) || []).filter(line => line.board !== true); },
    /** The lines of every slide by slide name (the editor's Keep drawings in the file; not the boards' lines). */
    byName() { return new Map(Array.from(this.strokes.keys()).filter(index => scenes[index] && this.slideLines(index).length).map(index => [scenes[index].dataset.name, this.slideLines(index)])); },
    /** Where a pointer event is on the stage, in stage pixels (to a tenth). */
    point(event) {
      const box = stage.getBoundingClientRect();
      return [clamp(Math.round((event.clientX - box.left) / box.width * CONFIG.stage.width * 10) / 10, 0, CONFIG.stage.width),
        clamp(Math.round((event.clientY - box.top) / box.height * CONFIG.stage.height * 10) / 10, 0, CONFIG.stage.height)];
    },
    /** Starts a line where the pen or highlighter touches. */
    start(event) {
      if (event.pointerType === 'pen') this.penAt = event.timeStamp;
      if (!this.mode || !scenes[state.currentIndex]) return;   // (a talk with no slides: nothing to draw on)
      event.preventDefault();
      if (!inkTakes(event, this.pointer, this.penAt)) return;
      this.pointer = event.pointerId;
      this.drawnOn = state.currentIndex;
      try { this.layer.setPointerCapture(event.pointerId); } catch (error) { /* a pointer that is gone already */ }
      this.drawing = Object.assign({ kind: this.mode, step: state.step, points: [this.point(event)] }, isBlank() ? { board: true } : {});
      if (!this.strokes.has(state.currentIndex)) this.strokes.set(state.currentIndex, []);
      this.strokes.get(state.currentIndex).push(this.drawing);
      this.render();
      this.send();
    },
    /** Adds a point to the line being drawn. */
    move(event) {
      if (event.pointerType === 'pen') this.penAt = event.timeStamp;
      if (!this.drawing || this.drawing.points.length >= INK_MAX_POINTS || !inkTakes(event, this.pointer, this.penAt)) return;
      const next = this.point(event), last = this.drawing.points[this.drawing.points.length - 1];
      if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 2) return;   // (a line, not thousands of dots)
      this.drawing.points.push(next);
      this.render();
      this.send();
    },
    /** Ends the line being drawn (by its own pointer, or Esc without one), sends the lines to the other window and keeps them in this browser. */
    end(event) {
      if (!this.drawing || (event && !inkTakes(event, this.pointer, this.penAt))) return;
      this.drawing = null;
      this.pointer = null;
      this.send(this.drawnOn);
      this.keep(this.drawnOn);
    },
    /** Draws the lines of the slide and click that are on; the layer takes the mouse only while a tool is on. */
    render() {
      if (!this.layer) return;
      stage.classList.toggle('is-inking', !!this.mode);
      stage.classList.toggle('is-board', isBlank() && (!!this.mode || this.shown().length > 0));   // (the board lies above the black or white screen while drawing or while it has lines)
      stage.dataset.ink = this.mode;
      const button = byId('btnPen');
      if (button) button.setAttribute('aria-pressed', String(!!this.mode));
      this.layer.innerHTML = inkPathsHtml(this.shown());
    },
    /** The lines of slide `slideIndex` (this one) to the other window, at most once a frame. */
    send(slideIndex = state.currentIndex) {
      if (this.sending.has(slideIndex) || sync.applyingRemoteMessage) return;
      this.sending.add(slideIndex);
      const flush = () => {
        if (this.sending.delete(slideIndex)) sendToPeer('ink', { slideIndex, strokes: this.strokes.get(slideIndex) || [] });
      };
      requestAnimationFrame(flush);
      setTimeout(flush, 50);
    },
    /** A new audience window: the lines of every slide (it starts without any). */
    sendAll() { this.strokes.forEach((strokes, slideIndex) => sendToPeer('ink', { slideIndex, strokes })); },
    /** The lines of a slide from the other window. */
    apply(payload) {
      const index = Number(payload.slideIndex);
      if (!Number.isInteger(index) || index < 0 || index >= scenes.length) return;
      if (this.drawing && index === state.currentIndex) return;   // (drawing here now: this window's lines win)
      const lines = inkLines(payload.strokes);
      if (lines.length) this.strokes.set(index, lines); else this.strokes.delete(index);
      if (index === state.currentIndex) this.render();
      this.keep(index);
    },
    /** This browser's store of the drawings, opened once (resolves to null where the browser has none). */
    store() {
      if (!this.db) this.db = openIdb('deck-ink', 1, { slides: {} }).catch(() => null);
      return this.db;
    },
    /** Keeps the lines of slide `index` in this browser (the presenting window only: the audience window gets them from it). */
    keep(index) {
      if (sync.isAudience || !scenes[index]) return;
      const name = scenes[index].dataset.name, lines = this.strokes.get(index);
      this.store().then(db => db && idbRun(db, 'slides', 'readwrite', store => (lines ? store.put(lines, name) : store.delete(name)))).catch(() => {});
    },
    /** After a reload: the lines kept in this browser come back, in both windows. */
    async restore() {
      if (sync.isAudience) return;
      const db = await this.store();
      if (!db) return;
      try {
        const names = await idbRun(db, 'slides', 'readonly', store => store.getAllKeys()), lists = await idbRun(db, 'slides', 'readonly', store => store.getAll());
        names.forEach((name, at) => {
          const index = scenes.findIndex(scene => scene.dataset.name === name), lines = inkLines(lists[at]);
          if (index >= 0 && lines.length && !this.strokes.has(index)) this.strokes.set(index, lines);
        });
      } catch (error) { return; }   // (a store this browser cannot read: the talk starts without them)
      this.render();
      this.sendAll();
    },
    /** A copy of the slides' own lines, by slide name, of the slides `names` (all of them without): what Keep drawings in the file takes. */
    taken(names) { return Array.from(this.byName()).filter(([name]) => !names || names.includes(name)).map(([name, lines]) => [name, lines.map(line => Object.assign({}, line, { points: line.points.slice() }))]); },
    /** Lines taken before (taken()) come back on their slides, under the lines drawn since, in both windows and in this browser. */
    bringBack(list) {
      list.forEach(([name, lines]) => {
        const index = scenes.findIndex(scene => scene.dataset.name === name);
        if (index < 0) return;
        this.strokes.set(index, inkLines(lines).concat(this.strokes.get(index) || []));
        sendToPeer('ink', { slideIndex: index, strokes: this.strokes.get(index) });
        this.keep(index);
      });
      this.render();
    },
    /** The lines of every slide go, in both windows and in this browser. */
    forget() {
      const indexes = Array.from(this.strokes.keys());
      this.strokes.clear();
      indexes.forEach(slideIndex => sendToPeer('ink', { slideIndex, strokes: [] }));
      this.store().then(db => db && idbRun(db, 'slides', 'readwrite', store => store.clear())).catch(() => {});
      this.render();
    },
    /** The lines in `list` (taken(); without it, all the slides' own lines) go, in both windows and in this browser; every other line, a board's too, stays. */
    forgetSlideLines(list) {
      const gone = list && new Map(list);
      Array.from(this.strokes.keys()).forEach(index => {
        if (gone && !(scenes[index] && gone.has(scenes[index].dataset.name))) return;
        let left = this.strokes.get(index) || [];
        if (gone) {
          left = left.slice();
          inkLines(gone.get(scenes[index].dataset.name)).forEach(line => {
            const text = JSON.stringify(line), at = left.findIndex(other => JSON.stringify(inkLines([other])[0]) === text);
            if (at >= 0) left.splice(at, 1);
          });
        } else left = left.filter(line => line.board === true);
        if (left.length) this.strokes.set(index, left); else this.strokes.delete(index);
        sendToPeer('ink', { slideIndex: index, strokes: left });
        this.keep(index);
      });
      this.render();
    },
    /** More › Clear all drawings (asked first). */
    clearAll() {
      if (!this.any()) { presenterHint(ui('toast.inkNone')); return; }
      if (!askToConfirm(ui('confirm.inkClearAll'))) return;
      this.forget();
      presenterHint(ui('toast.inkCleared'));
    },
    /** More › Save drawings as a PDF: every slide in its end state with its lines, through the print window. */
    printPdf() {
      if (!this.anyOnSlides()) { presenterHint(ui('toast.inkNone')); return; }
      printSlides(false, undefined, true);
    },
  };

  /** True when the mouse is over the slide. Without the presenter view the whole window counts;
      in the presenter view only the large slide on the left. */
  function isOverSlide(event) {
    if (settingsPanel.isOpen() || editorIsOpen()) return false;
    if (!presenter.panel) return true;
    return presenter.panel.querySelector('.presenter-main').contains(event.target) && !event.target.closest('.qa-layer');   // (not over the private search)
  }

  /** Sets up the pen layer and the mouse and wheel of the spotlight and zoom. */
  function setUpPointerTools() {
    ink.setUp();
    document.addEventListener('mousemove', event => pointerTools.onMouseMove(event), { passive: true });
    document.addEventListener('wheel', event => pointerTools.onWheel(event), { passive: false });
    document.addEventListener('keyup', event => { if (event.key === 'Control') pointerTools.holdLaser(false); });   // (Ctrl let go: the held laser dot goes)
    window.addEventListener('blur', () => pointerTools.holdLaser(false));
  }

  /** Full screen on or off. */
  function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        const leaving = document.exitFullscreen();
        if (leaving && leaving.catch) leaving.catch(() => {});
      }
      else if (root.requestFullscreen) {
        const request = root.requestFullscreen();
        if (request && request.catch) request.catch(() => {});
      }
    } catch (e) { /* not allowed here */ }
  }

  /** Animations on or off when the computer asks for reduced motion, in both windows. */
  function toggleForcedMotion() {
    setForceMotion(!isMotionForced());
    sendToPeer('motion', { on: isMotionForced() });
    if (!sync.isAudience) showToast(motion.reduced ? ui('toast.animationsOff') : ui('toast.animationsOn'));
  }

