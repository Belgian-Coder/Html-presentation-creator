//@ Section 20d: editorTimeline methods for right-click easing, zoom, snapping, drags (bar, keyframe, box, dot) and writing, second half of 20d-editor-timeline.
//@ inside: const editorTimeline = { ... } (from 20d-timeline-show; the object ends here)
//@ uses: editor, editorCanvas, escapeHtml, editorMotion, showToast, clamp, editorTools, CONFIG (from 17-editor-core-editor, 18-editor-canvas, 03-helpers, 20b-editor-motion, 03c-interface, 19-tools-animations-2, 01-config)
//@ where: editor-only
    /** Right-click on a segment, a ◆ or a bar of an animation of its own: the easings for those segments. */
    onContextMenu(event) {
      const target = event.target;
      const part = target.closest('.tl-seg, .tl-key, .tl-dot, .tl-bar');
      const rowBox = target.closest('.tl-row');
      if (!part || !rowBox) return;
      const row = this.rowOf(rowBox.dataset.path);
      event.preventDefault();
      if (!row || !row.own) { showToast(ui(row && row.definition ? 'editor.tlShared' : 'editor.tlKeyNeedsOwn')); return; }
      const count = sortedKeyframes(row.definition).length;
      const segmentOf = index => Math.min(index, count - 2);   // the last ◆: the segment into it
      let targets;
      if (part.matches('.tl-seg')) targets = [{ row, indexes: [Number(part.dataset.index)] }];
      else if (part.matches('.tl-key, .tl-dot')) {
        const id = row.path + '|' + part.dataset.index;
        targets = this.selectedKeys.has(id) && this.selectedKeys.size > 1
          ? this.selectedSets().map(set => ({ row: set.row, indexes: Array.from(new Set(set.picked.map(index => Math.min(index, set.frames.length - 2)))) }))
          : [{ row, indexes: [segmentOf(Number(part.dataset.index))] }];
      } else targets = [{ row, indexes: Array.from({ length: count - 1 }, (unused, index) => index) }];
      this.openEaseMenu(event.clientX, event.clientY, targets);
    },
    /** Ease ▾: the selected ◆, else the selected element's whole animation. */
    easeButton(button) {
      let targets = this.selectedKeys.size ? this.selectedSets().map(set => ({ row: set.row, indexes: Array.from(new Set(set.picked.map(index => Math.min(index, set.frames.length - 2)))) })) : [];
      if (!targets.length) {
        const element = editorCanvas.selected;
        const name = element && element.getAttribute('data-animation');
        const definition = name && editor.animations()[name];
        const shared = definition && editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length > 1;
        if (!definition || shared) { showToast(ui(shared ? 'editor.tlShared' : 'editor.tlEaseNothing')); return; }   // (shown in this part or not)
        targets = [{ row: { name, definition }, indexes: Array.from({ length: sortedKeyframes(definition).length - 1 }, (unused, index) => index) }];
      }
      const box = button.getBoundingClientRect();
      this.openEaseMenu(box.left, box.bottom + 4, targets);
    },
    /** The right-click menu of easings for the selected segments, at x, y. */
    openEaseMenu(x, y, targets) {
      this.closeEaseMenu();
      const segments = targets.reduce((sum, target) => sum + target.indexes.length, 0);
      const menu = document.createElement('div');
      menu.className = 'editor-menu tl-ease-menu';
      menu.setAttribute('role', 'menu');
      menu.innerHTML = '<p class="editor-note">' + escapeHtml(ui(segments === 1 ? 'editor.tlEaseForOne' : 'editor.tlEaseFor', { count: segments })) + '</p>' +
        EASE_CHOICES.map(([value, label]) => '<button role="menuitem" data-tl-ease="' + escapeHtml(value) + '">' + easeCurveSvg(segmentEasing(value) || 'ease-out', 26) + '<span>' + escapeHtml(ui(label)) + '</span></button>').join('');
      editor.element.appendChild(menu);
      placeMenuAt(menu, x, y);
      menu.addEventListener('click', event => { const item = event.target.closest('[data-tl-ease]'); if (item) { this.closeEaseMenu(); if (this.applyEase(targets, item.dataset.tlEase)) showToast(ui('editor.tlEaseDone', { name: item.textContent.trim() })); } });
      this.easeOutside = event => { if (!menu.contains(event.target)) this.closeEaseMenu(); };
      this.easeKeys = event => {
        const items = Array.from(menu.querySelectorAll('button')), index = items.indexOf(document.activeElement);
        event.stopPropagation();   // never the slide (Delete, arrows, Ctrl+Z …) while the menu is open
        if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
          if (items[next]) items[next].focus();
        } else if (event.key === 'Enter' || event.key === ' ') { /* the focused item presses itself */ }
        else if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) { event.preventDefault(); this.closeEaseMenu(); }
      };
      document.addEventListener('pointerdown', this.easeOutside, true);
      window.addEventListener('keydown', this.easeKeys, true);
      this.easeMenu = menu;
      const first = menu.querySelector('button');
      if (first) focusMenuRow(first);
    },
    /** Closes the easing menu (the keyboard goes back to the timeline). */
    closeEaseMenu() {
      if (!this.easeMenu) return;
      const hadFocus = this.easeMenu.contains(document.activeElement);
      this.easeMenu.remove();
      if (hadFocus && this.box()) this.box().focus({ preventScroll: true });
      this.easeMenu = null;
      document.removeEventListener('pointerdown', this.easeOutside, true);
      window.removeEventListener('keydown', this.easeKeys, true);
    },
    /** The chosen easing on those segments (one undo step); '' = the animation's own. True when it was done. */
    applyEase(targets, value) {
      const definitions = editor.animations();
      const list = targets.filter(target => definitions[target.row.name]);
      if (!list.length) return;
      const elements = list.map(({ row }) => (row.path === undefined ? editorCanvas.selected : this.elementAt(row.path)));
      if (elements.includes(null) || editorLayers.refuses(elements)) return;   // (null: the element is gone since)
      editorMotion.changeOwn(ui('editor.tlHistoryEase'), list.map(({ indexes }, at) => ({ element: elements[at], edit: definition => {
        const frames = sortedKeyframes(definition);
        indexes.forEach(index => { if (!frames[index]) return; if (value) frames[index].ease = value; else delete frames[index].ease; });
        definition.keyframes = frames;
      } })));
      this.selectionStamp = this.stamp();   // our own change: the selected ◆ stay selected
      editor.changed(editor.selected);
      editor.renderAll();
      return true;
    },

    /** ◆ at the playhead: a keyframe there for the selected element (its own animation). */
    addKeyAtPlayhead() {
      const element = editorCanvas.selected;
      const ms = editorMotion.playhead;
      if (!element || ms === null || this.section) { showToast(ui('editor.tlKeyHereNote')); return; }
      if (!element.hasAttribute('data-animation')) { showToast(ui('editor.tlKeyNeedsOwn')); return; }
      editorMotion.addKey(element, ms, {}, editorMotion.shownValues(element));
    },
    /** A field of the timeline changed: a new lane, or the click number of an element. */
    onChange(event) {
      const lane = event.target.closest('[data-tl-add-lane]');
      if (lane) { const target = this.rowOf(lane.dataset.path); if (target && target.own && lane.value) this.setLane(target, lane.value, true); return; }
      const field = event.target.closest('[data-tl-step]');
      if (!field) return;
      const element = this.elementAt(field.dataset.path);
      if (!element) return;
      if (editorLayers.refuses([element])) { this.render(); return; }
      const number = clamp(parseInt(field.value, 10) || 1, 1, 40);
      editorCanvas.change(() => editorCanvas.setClickNumber(element, number), { rerender: true, keepClicks: true });
      this.section = revealStepOf(element) || number;   // follow it to its click
      this.render();
    },
    /** Ctrl and the wheel zoom the timeline at the pointer. */
    onWheel(event) {
      if (!(event.ctrlKey || event.metaKey) || !this.scale) return;   // a plain wheel scrolls
      event.preventDefault();
      this.zoomBy(Math.exp(-event.deltaY * 0.0015), event.clientX);
    },
    /** Zooms the timeline by `factor`, keeping the time under `clientX` in its place. */
    zoomBy(factor, clientX) {
      if (!this.scale) return;
      const body = this.box().querySelector('.timeline-body');
      const label = CONFIG.editor.timelineLabelPx;
      const anchorX = clientX === undefined ? body.clientWidth / 2 + label / 2 : clientX - body.getBoundingClientRect().left;
      const ms = (body.scrollLeft + anchorX - label) / this.scale.px;   // the moment under the pointer stays there
      this.zoom = clamp(this.scale.px * factor, this.scale.fit * .5, 2);
      this.render();
      body.scrollLeft = Math.max(0, ms * this.zoom + label - anchorX);
    },
    /** Pulls a moment (ms) to a start or end of the other rows, or to the playhead, when it is a few px away. */
    pull(ms, path, alt) {
      if (alt || !this.scale) { this.snapLine(null); return { ms: Math.max(0, Math.round(ms)), text: '' }; }
      const reach = CONFIG.editor.barPullPx / this.scale.px;
      const marks = [];
      this.rows().rows.forEach(row => {
        if (row.path === path) return;
        const name = editorTools.labelOf(row.element);
        marks.push({ at: row.timing.start, text: ui('editor.snapStartOf', { label: name }) });
        if (row.timing.length !== Infinity) marks.push({ at: row.timing.start + row.timing.length, text: ui('editor.snapEndOf', { label: name }) });
      });
      if (this.scale.kind === 'slide' && editorMotion.playhead !== null) marks.push({ at: editorMotion.playhead, text: ui('editor.tlPlayhead') });
      const near = marks.filter(mark => Math.abs(mark.at - ms) < reach).sort((a, b) => Math.abs(a.at - ms) - Math.abs(b.at - ms))[0];
      this.snapLine(near ? near.at : null);
      return near ? { ms: Math.max(0, Math.round(near.at)), text: near.text } : { ms: Math.max(0, Math.round(ms / 10) * 10), text: '' };
    },
    /** A line down the tracks at the moment a drag is pulled to (another bar's start or end, the red line); null takes it away. */
    snapLine(ms) {
      const grid = this.box().querySelector('.tl-grid');
      let line = grid && grid.querySelector('.tl-snap');
      if (ms === null) { if (line) line.remove(); return; }
      if (!grid) return;
      if (!line) { grid.insertAdjacentHTML('beforeend', '<div class="tl-snap"></div>'); line = grid.lastElementChild; }
      line.style.left = (CONFIG.editor.timelineLabelPx + ms * this.scale.px) + 'px';
    },
    /** The small time label beside the pointer while dragging (no text: hidden). */
    readout(event, text) {
      const box = this.box().querySelector('.tl-readout');
      box.hidden = !text;
      box.textContent = text;
      const area = this.box().getBoundingClientRect();
      box.style.left = clamp(event.clientX - area.left + 12, 0, area.width - 200) + 'px';
      box.style.top = Math.max(0, event.clientY - area.top - 30) + 'px';
    },
    /** A drag inside the panel: the moves, then `done(moved, lastEvent)`. The panel is not redrawn meanwhile. */
    follow(event, onMove, done) {
      this.dragging = true;
      const startX = event.clientX;
      let moved = false, last = event;
      const move = moveEvent => { last = moveEvent; if (Math.abs(moveEvent.clientX - startX) > 2) moved = true; if (moved) onMove(moveEvent, moveEvent.clientX - startX); };
      const up = upEvent => {
        window.removeEventListener('pointermove', move, true);
        window.removeEventListener('pointerup', up, true);
        window.removeEventListener('pointercancel', up, true);
        this.dragging = false;
        this.box().querySelector('.tl-readout').hidden = true;
        this.snapLine(null);
        done(moved && upEvent.type !== 'pointercancel', last, upEvent.type === 'pointercancel');
      };
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', up, true);
      window.addEventListener('pointercancel', up, true);
    },
    /** Drags the playhead along the timeline's ruler; the slide shows that moment. */
    startScrub(event, ruler) {
      const left = ruler.getBoundingClientRect().left;   // (the first scrub draws the panel again: the old ruler is gone then)
      const at = clientX => { const now = this.box().querySelector('.tl-ruler'); return clamp(Math.round((clientX - (now && now.isConnected ? now.getBoundingClientRect().left : left)) / this.scale.px / 10) * 10, 0, Math.round(this.scale.total)); };
      const head = () => this.box().querySelector('.tl-playhead');
      editorMotion.scrubTo(at(event.clientX), true);
      if (!head()) this.render();
      this.follow(event, moveEvent => {
        const ms = at(moveEvent.clientX);
        editorMotion.scrubTo(ms, true);
        const line = head();
        if (line) { line.style.left = (CONFIG.editor.timelineLabelPx + ms * this.scale.px) + 'px'; line.dataset.time = (ms / 1000).toFixed(2) + ' s'; }
        this.showTime(ms);
      }, (moved, last) => editorMotion.scrubTo(at(last.clientX)));   // drawn again with the playhead there
    },
    /** The bar (later / earlier), its left end (the start) or its right end (how long). */
    startBarDrag(event, part) {
      const rowBox = part.closest('.tl-row');
      const row = this.rowOf(rowBox.dataset.path);
      if (!row) return;
      const what = this.whatDragDoes(row);
      const mode = part.dataset.tl === 'start' ? what.start : part.dataset.tl === 'end' ? what.end : what.bar;
      const bar = rowBox.querySelector('.tl-bar');
      const segment = part.dataset.tl === 'seg' ? part : null;
      if (!mode) { if (!segment) showToast(ui(what.note)); return; }
      const px = this.scale.px, start = row.timing.start, length = row.timing.length === Infinity ? null : row.timing.length;
      // an animation that repeats: the bar shows all its runs; its ends change one run (the duration in the file)
      const repeat = row.definition ? (row.definition.repeat === 'infinite' ? Infinity : Math.max(1, Number(row.definition.repeat) || 1)) : 1;
      const oneRun = row.definition ? Math.max(1, Number(row.definition.duration) || 800) : length;
      const order = parseFloat(row.element.style.getPropertyValue('--order')) || 0, stagger = editorTools.staggerMs();
      const baseLeft = parseFloat(bar.style.left) || 0;
      let result = null;
      bar.classList.add('is-dragging');
      this.follow(event, (moveEvent, dx) => {
        const ms = dx / px;
        if (mode === 'order') {
          const value = clamp(Math.round(order + ms / stagger), 0, 40);
          result = { order: value };
          bar.style.left = (baseLeft + (value - order) * stagger * px) + 'px';
          this.readout(moveEvent, ui('editor.dragOrder', { order: value }));
        } else if (mode === 'delay') {   // the whole bar: its start, pulled to the others
          const pulled = this.pull(start + ms, row.path, moveEvent.altKey);
          result = { delay: pulled.ms };
          bar.style.left = (pulled.ms * px) + 'px';
          rowBox.querySelectorAll('.tl-key, .tl-seg').forEach(node => { node.style.translate = ((pulled.ms - start) * px) + 'px 0'; });
          this.readout(moveEvent, ui('editor.tlStartsAt', { s: (pulled.ms / 1000).toFixed(2) }) + (pulled.text ? ' = ' + pulled.text : ''));
        } else if (mode === 'start' && repeat === Infinity) {   // a loop has no end to keep: its start only
          const pulled = this.pull(start + ms, row.path, moveEvent.altKey);
          result = { delay: pulled.ms };
          bar.style.left = (pulled.ms * px) + 'px';
          this.readout(moveEvent, ui('editor.tlStartsAt', { s: (pulled.ms / 1000).toFixed(2) }) + (pulled.text ? ' = ' + pulled.text : ''));
        } else if (mode === 'start') {   // its left end: the start moves, the end of (the first run) stays
          const pulled = this.pull(start + ms, row.path, moveEvent.altKey);
          const from = Math.max(0, Math.min(pulled.ms, start + Math.max(0, oneRun - 50)));   // (a run under 50 ms: it starts no earlier than the slide)
          result = { delay: from, duration: oneRun - (from - start) };
          bar.style.left = (from * px) + 'px';
          bar.style.width = ((oneRun - (from - start)) * repeat * px) + 'px';
          this.readout(moveEvent, ui('editor.tlStartsAt', { s: (from / 1000).toFixed(2) }) + (pulled.text ? ' = ' + pulled.text : ''));
        } else {   // its right end: how long it takes (an animation of its own: its duration; otherwise its speed)
          const pulled = this.pull(start + (length || 0) + ms, row.path, moveEvent.altKey);
          const span = Math.max(50 * repeat, pulled.ms - start);   // all its runs
          result = mode === 'duration' ? { duration: span / repeat } : { speed: span };
          bar.style.width = (span * px) + 'px';
          this.readout(moveEvent, ui('editor.tlTakes', { s: (span / repeat / 1000).toFixed(2) }) + (repeat > 1 ? ' × ' + repeat : '') + (pulled.text ? ' = ' + pulled.text : ''));
        }
      }, (moved, last, cancelled) => {
        bar.classList.remove('is-dragging');
        if (cancelled) { if (result) this.render(); return; }   // (taken over by the browser: the bar goes back, no easing menu)
        if (!moved || !result) {
          if (segment && row.definition) editorMotion.openEase(segment, row.element, Number(segment.dataset.index));   // a click on the line between two ◆
          return;   // (no redraw: a double-click on the bar still reaches it)
        }
        this.write(row, result);
      });
    },
    /** A ◆ to another moment: the others keep theirs (the first and last one: the start and the end). */
    /** The rows with selected ◆ and their keyframes and moments: [{ row, frames, times, picked: [indexes] }]. */
    selectedSets() {
      const byPath = new Map();
      this.selectedKeys.forEach(id => { const [path, index] = id.split('|'); if (!byPath.has(path)) byPath.set(path, []); byPath.get(path).push(Number(index)); });
      return Array.from(byPath.entries()).map(([path, picked]) => {
        const row = this.rowOf(path);
        if (!row || !row.own) return null;
        const frames = sortedKeyframes(row.definition), duration = Math.max(1, Number(row.definition.duration) || 800);
        return { row, frames, times: frames.map(frame => row.timing.start + frame.at / 100 * duration), picked: picked.filter(index => index < frames.length).sort((a, b) => a - b) };
      }).filter(Boolean);
    },
    /** What the selected ◆ belong to: the slide and the animations of their rows (as text). */
    stamp() {
      const definitions = editor.animations();
      const paths = Array.from(new Set(Array.from(this.selectedKeys, id => id.split('|')[0])));
      return (editor.selected ? editor.selected.getAttribute('data-name') : '') + '|' + this.section + '|' + paths.map(path => {
        const element = this.elementAt(path);
        const name = element && element.getAttribute('data-animation');
        return path + ':' + (name ? JSON.stringify(definitions[name] || null) : '');
      }).join(';');
    },
    /** Marks the selected keyframes and dots on the timeline. */
    markSelected() {
      this.selectionStamp = this.stamp();
      this.box().querySelectorAll('.tl-key, .tl-dot').forEach(node => node.classList.toggle('is-selected', this.selectedKeys.has(node.dataset.path + '|' + node.dataset.index)));
    },
    /** A ◆ (and the other selected ones) to another moment; each keeps between its neighbours that stay. Shift+click: add or take out. */
    startKeyDrag(event, key) {
      const id = key.dataset.path + '|' + key.dataset.index;
      if (event.shiftKey) { if (this.selectedKeys.has(id)) this.selectedKeys.delete(id); else this.selectedKeys.add(id); this.markSelected(); this.box().focus({ preventScroll: true }); return; }
      if (!this.selectedKeys.has(id)) { this.selectedKeys.clear(); this.selectedKeys.add(id); }
      this.markSelected();
      this.box().focus({ preventScroll: true });   // Delete removes them
      const sets = this.selectedSets();
      const own = sets.find(set => set.row.path === key.dataset.path);
      if (!own) return;
      const anchor = own.times[Number(key.dataset.index)];
      const { low, high } = this.limitsOf(sets);
      let shift = 0;
      this.follow(event, (moveEvent, dx) => {
        const pulled = this.pull(anchor + dx / this.scale.px, key.dataset.path, moveEvent.altKey);
        shift = clamp(pulled.ms - anchor, low, high);
        sets.forEach(({ row, times, picked }) => picked.forEach(index => this.box().querySelectorAll('.tl-key[data-path="' + row.path + '"][data-index="' + index + '"], .tl-dot[data-path="' + row.path + '"][data-index="' + index + '"]')
          .forEach(node => { node.style.left = ((times[index] + shift) * this.scale.px) + 'px'; })));
        this.readout(moveEvent, ui('editor.tlKeyTooltip', { time: Math.round(anchor + shift) }) + (this.selectedKeys.size > 1 ? ' · ' + ui('editor.tlKeysMoving', { count: this.selectedKeys.size }) : '') + (pulled.text ? ' = ' + pulled.text : ''));
      }, done => {
        if (!done || !shift) { this.render(); return; }
        sets.forEach(set => set.picked.forEach(index => { set.times[index] += shift; }));
        this.writeFrames(sets, this.selectedKeys.size > 1 ? 'editor.tlHistoryKeysMove' : 'editor.historyKeyTime');
      });
    },
    /** How far the selected ◆ may go together: none passes a neighbour that is not selected (5 ms apart), none before 0. */
    limitsOf(sets) {
      let low = -Infinity, high = Infinity;
      sets.forEach(({ times, picked }) => picked.forEach(index => {
        let before = index - 1; while (before >= 0 && picked.includes(before)) before--;
        let after = index + 1; while (after < times.length && picked.includes(after)) after++;
        low = Math.max(low, before >= 0 ? times[before] + 5 - times[index] : -times[index]);
        if (after < times.length) high = Math.min(high, times[after] - 5 - times[index]);
      }));
      return { low, high };
    },
    /** A box drawn on the tracks: the ◆ (and dots) in it are selected (Shift: added). A click there: none. */
    startBoxSelect(event) {
      const grid = this.box().querySelector('.tl-grid');
      if (!grid) return;
      const origin = grid.getBoundingClientRect();
      const box = document.createElement('div');
      box.className = 'tl-select-box';
      grid.appendChild(box);
      const from = { x: event.clientX, y: event.clientY };
      let to = from;
      const draw = () => Object.assign(box.style, { left: (Math.min(from.x, to.x) - origin.left) + 'px', top: (Math.min(from.y, to.y) - origin.top) + 'px', width: Math.abs(to.x - from.x) + 'px', height: Math.abs(to.y - from.y) + 'px' });
      this.follow(event, moveEvent => { to = { x: moveEvent.clientX, y: moveEvent.clientY }; draw(); }, done => {
        box.remove();
        if (!event.shiftKey) this.selectedKeys.clear();
        if (done) {
          const left = Math.min(from.x, to.x), right = Math.max(from.x, to.x), top = Math.min(from.y, to.y), bottom = Math.max(from.y, to.y);
          this.box().querySelectorAll('.tl-key:not(.is-fixed), .tl-dot:not(.is-fixed)').forEach(node => {
            const b = node.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
            if (cx >= left && cx <= right && cy >= top && cy <= bottom) this.selectedKeys.add(node.dataset.path + '|' + node.dataset.index);
          });
        }
        this.markSelected();
        this.box().focus({ preventScroll: true });
      });
    },
    /** A dot of the graph: up or down its value, left or right its moment (one undo step). */
    startDotDrag(event, dot) {
      const row = this.rowOf(dot.dataset.path);
      if (!row || !row.own) return;
      const index = Number(dot.dataset.index), lane = dot.dataset.lane;
      this.selectedKeys.clear();
      this.selectedKeys.add(row.path + '|' + index);
      this.markSelected();
      this.box().focus({ preventScroll: true });
      const track = dot.parentElement, low = Number(track.dataset.low), high = Number(track.dataset.high);
      const height = CONFIG.editor.timelineGraphPx, pad = 7;
      const frames = sortedKeyframes(row.definition), duration = Math.max(1, Number(row.definition.duration) || 800);
      const times = frames.map(frame => row.timing.start + frame.at / 100 * duration);
      const startTop = parseFloat(dot.style.top), startY = event.clientY;
      const before = index ? times[index - 1] + 5 : 0, after = index < times.length - 1 ? times[index + 1] - 5 : Infinity;
      let value = this.valueOf(frames[index], lane), time = times[index], changed = false;
      const startedY = { done: false };
      this.dragging = true;
      const move = moveEvent => {
        const dy = moveEvent.clientY - startY, dx = moveEvent.clientX - event.clientX;
        if (!startedY.done && Math.abs(dy) + Math.abs(dx) < 3) return;
        startedY.done = changed = true;
        const top = clamp(startTop + dy, pad, height - pad);
        let raw = low + (1 - (top - pad) / (height - 2 * pad)) * (high - low);
        if (lane === 'opacity') raw = clamp(raw, 0, 1);
        if (['scale', 'scaleX', 'scaleY', 'blur', 'brightness'].includes(lane)) raw = Math.max(0, raw);
        value = ['opacity', 'scale', 'scaleX', 'scaleY', 'brightness'].includes(lane) ? Math.round(raw * 100) / 100 : Math.round(raw);
        time = moveEvent.shiftKey ? times[index] : clamp(this.pull(times[index] + dx / this.scale.px, row.path, moveEvent.altKey).ms, before, after);   // Shift: only the value
        dot.style.top = top + 'px';
        dot.style.left = (time * this.scale.px) + 'px';
        this.readout(moveEvent, lane + ' ' + value + ' · ' + Math.round(time) + ' ms');
      };
      const up = upEvent => {
        window.removeEventListener('pointermove', move, true);
        ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, up, true));
        this.dragging = false;
        this.box().querySelector('.tl-readout').hidden = true;
        this.snapLine(null);
        if (!changed || upEvent.type === 'pointercancel') { this.render(); return; }   // (taken over by the browser: nothing is written)
        frames[index][lane] = value;
        times[index] = time;
        this.writeFrames([{ row, frames, times }], 'editor.tlHistoryValue');
      };
      window.addEventListener('pointermove', move, true);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, up, true));
    },
    /** Drags the top edge of the timeline to make it taller or lower. */
    startResize(event) {
      event.preventDefault();
      const startY = event.clientY, from = this.height;
      this.dragging = true;
      const move = moveEvent => { this.height = clamp(Math.round(from - (moveEvent.clientY - startY)), 120, Math.round(window.innerHeight * .6)); this.apply(); };
      const up = () => {
        window.removeEventListener('pointermove', move, true);
        ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, up, true));
        this.dragging = false;
        this.remember();
        this.render();
        if (editorCanvas.stageElement) editorCanvas.fit();
      };
      window.addEventListener('pointermove', move, true);
      ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, up, true));
    },

    /* ======== WRITING ======== */

    /** A finished drag: one undo step. */
    write(row, result) {
      if (editorTools.playStep >= 0) editorTools.stopPlaying();   // the still slide is what changes
      const element = this.elementAt(row.path);
      if (!element) { this.render(); return; }
      if (!('order' in result) && editorLayers.refuses([element])) { this.render(); return; }   // (the reading order may move, its timing not)
      if ('order' in result) { editor.nextLabel = ui('editor.tlHistoryOrder'); editorCanvas.change(() => element.style.setProperty('--order', result.order), { rerender: true }); editor.nextLabel = null; return; }
      if ('speed' in result) {
        editor.nextLabel = ui('editor.tlHistorySpeed');
        editorCanvas.change(() => editorLayers.setSpeed(element, Math.round(result.speed) + 'ms'), { rerender: true });
        editor.nextLabel = null;
        return;
      }
      if (!editor.animations()[row.name]) { this.render(); return; }
      editorMotion.changeOwn(ui(result.duration !== undefined && result.delay === undefined ? 'editor.tlHistoryLength' : 'editor.tlHistoryStart'), [{ element, edit: definition => {
        if (result.delay !== undefined) definition.delay = Math.max(0, Math.round(result.delay));
        if (result.duration !== undefined) definition.duration = Math.max(1, Math.round(result.duration));
      } }]);
      editor.renderAll();
    },
    /** New moments (and values) for the keyframes of one or more rows, [{ row, frames, times }]: delay, duration and each
        "at" again. One undo step. */
    writeFrames(sets, label) {
      const definitions = editor.animations();
      const list = sets.filter(set => definitions[set.row.name]);
      if (!list.length) return;
      const elements = list.map(set => this.elementAt(set.row.path));
      if (elements.includes(null) || editorLayers.refuses(elements)) { this.render(); return; }
      editorMotion.changeOwn(ui(label), list.map(({ frames, times }, at) => ({ element: elements[at], edit: definition => {
        const order = frames.map((frame, i) => ({ frame, time: times[i] })).sort((a, b) => a.time - b.time);
        const first = order[0].time, last = order[order.length - 1].time, span = Math.max(1, last - first);
        definition.delay = Math.max(0, Math.round(first));
        definition.duration = Math.round(span);
        definition.keyframes = order.map(({ frame, time }) => Object.assign({}, frame, { at: Math.round((time - first) / span * 1000) / 10 }));
      } })));
      this.selectionStamp = this.stamp();   // our own change: the selected ◆ stay selected
      editor.renderAll();
    },
    /** Keys while the panel has the keyboard: Delete removes the selected ◆. True when handled. */
    onKey(event) {
      const box = this.box();
      if (!box || !box.contains(document.activeElement) || document.activeElement.matches('input, select')) return false;
      const ctrl = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
      // ◆ selected / ◆ copied: Ctrl+C / Ctrl+V are the keyframes'; otherwise they stay the element's
      if (ctrl && event.key.toLowerCase() === 'c' && this.selectedKeys.size) { event.preventDefault(); this.copyKeys(); return true; }
      if (ctrl && event.key.toLowerCase() === 'v' && this.keyClipboard && this.keyClipboard.length) { event.preventDefault(); this.pasteKeys(); return true; }
      if (event.key === 'Delete' || event.key === 'Backspace') {   // the panel has the keyboard: never the element on the slide
        event.preventDefault();
        if (!this.selectedKeys.size) return true;
        const sets = this.selectedSets();
        let refused = false;
        sets.forEach(set => {
          if (set.frames.length - set.picked.length < 2) { refused = true; set.skip = true; return; }   // an animation keeps two keyframes
          set.picked.slice().reverse().forEach(index => { set.frames.splice(index, 1); set.times.splice(index, 1); });
        });
        if (refused) showToast(ui('editor.tlKeyLast'));
        const several = this.selectedKeys.size > 1;
        this.selectedKeys.clear();
        this.markSelected();   // (when every row refused, nothing is drawn again)
        this.writeFrames(sets.filter(set => !set.skip), several ? 'editor.tlHistoryKeysDelete' : 'editor.tlHistoryKeyDelete');
        return true;
      }
      if (event.key === 'Escape' && this.selectedKeys.size) { this.selectedKeys.clear(); this.markSelected(); return true; }
      if (ctrl && event.key.toLowerCase() === 'a') {   // every ◆ in the timeline (of animations of their own)
        event.preventDefault();
        box.querySelectorAll('.tl-key:not(.is-fixed)').forEach(key => this.selectedKeys.add(key.dataset.path + '|' + key.dataset.index));
        this.markSelected();
        return true;
      }
      if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && this.selectedKeys.size && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();   // the selected ◆ a little earlier or later (Shift: more), never past a neighbour
        const sets = this.selectedSets();
        if (!sets.length) return true;
        const { low, high } = this.limitsOf(sets);
        const shift = clamp((event.shiftKey ? CONFIG.editor.timelineNudgeBigMs : CONFIG.editor.timelineNudgeMs) * (event.key === 'ArrowLeft' ? -1 : 1), low, high);
        if (!shift || Math.sign(shift) !== (event.key === 'ArrowLeft' ? -1 : 1)) return true;   // no room that way (never the other way)
        sets.forEach(set => set.picked.forEach(index => { set.times[index] += shift; }));
        this.writeFrames(sets, 'editor.tlHistoryKeysNudge');
        return true;
      }
      return false;
    },
  };
