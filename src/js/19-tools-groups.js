//@ Section 19: editorTools methods for groups, stagger, zoom, timeline drag, right-click menu, find and replace. Closes `editorTools`.
//@ inside: const editorTools = { ... } (from 19-tools-clipboard; the object ends here)
//@ uses: editor, editorCanvas, showToast, editorLayers, clamp, escapeHtml, CONFIG, stage (from 17-editor-core, 18-editor-canvas, 03-helpers, 20-editor-extras, 01-config, 02-state)
//@ where: editor-only
    /* ---- Groups (Ctrl+G): elements placed freely together in one box that moves, turns and animates as one ---- */
    groupSelection() {
      const members = this.group.length > 1 ? this.inDocumentOrder(this.group) : [];
      if (members.length < 2) { showToast(ui('editor.groupNeedsTwo')); return; }
      if (members.some(member => !editorCanvas.isFree(member))) { showToast(ui('editor.groupOnlyFree')); return; }
      const parent = members[0].parentElement;
      if (members.some(member => member.parentElement !== parent)) { showToast(ui('editor.groupSameParent')); return; }
      if (editorLayers.refuses(members)) return;
      editor.nextLabel = ui('editor.historyGroup');
      editorCanvas.change(() => {
        const boxes = members.map(member => ({ member, x: editorCanvas.freeValue(member, '--x'), y: editorCanvas.freeValue(member, '--y'), w: member.offsetWidth, h: member.offsetHeight }));
        const left = Math.min(...boxes.map(box => box.x)), top = Math.min(...boxes.map(box => box.y));
        const right = Math.max(...boxes.map(box => box.x + box.w)), bottom = Math.max(...boxes.map(box => box.y + box.h));
        const box = document.createElement('div');
        box.className = 'group is-free';
        box.setAttribute('data-group', '');
        box.setAttribute('data-editor-name', ui('editor.groupName'));
        box.style.setProperty('--x', Math.round(left) + 'px');
        box.style.setProperty('--y', Math.round(top) + 'px');
        box.style.setProperty('--w', Math.round(right - left) + 'px');
        box.style.setProperty('--h', Math.round(bottom - top) + 'px');
        members[0].before(box);
        boxes.forEach(({ member, x, y }) => {   // their places now count from the group's corner
          member.style.setProperty('--x', Math.round(x - left) + 'px');
          member.style.setProperty('--y', Math.round(y - top) + 'px');
          box.appendChild(member);
        });
        this.group = [];
        this.drawGroup();
        editorCanvas.selected = box;
      }, { rerender: true });
      editor.nextLabel = null;
      showToast(ui('editor.grouped', { count: members.length }));
    },
    /** Ctrl+Shift+G: the group's elements back on their own, where they are now (its own turn and animation go). */
    ungroupSelection() {
      const box = editorCanvas.selected && editorCanvas.selected.closest('[data-group]');
      if (!box || !editorCanvas.scene.contains(box)) { showToast(ui('editor.ungroupNothing')); return; }
      if (editorLayers.refuses([box])) return;
      const lost = box.hasAttribute('data-animation') || box.hasAttribute('data-morph') || box.hasAttribute('data-css');   // its own animation, morph or rules (a turn, a layer and how it appears go to its members)
      editor.nextLabel = ui('editor.historyUngroup');
      let children = [];
      editorCanvas.change(() => {
        const left = editorCanvas.freeValue(box, '--x'), top = editorCanvas.freeValue(box, '--y');
        const turn = parseFloat(box.style.rotate) || 0, radians = turn * Math.PI / 180, cos = Math.cos(radians), sin = Math.sin(radians);
        const middle = { x: box.offsetWidth / 2, y: box.offsetHeight / 2 };   // a group turns around its middle
        // how the group appeared (with the slide, or on a click with its effect, speed and easing) and its layer
        const order = box.classList.contains('reveal') ? (parseFloat(box.style.getPropertyValue('--order')) || 0) : null;
        const step = Number(box.getAttribute('data-reveal-step')) || 0, effect = box.getAttribute('data-reveal-effect');
        const speed = editorLayers.speedOf(box), ease = editorLayers.easeOf(box), layer = box.style.zIndex;
        const ownLayer = !!(turn || layer || box.hasAttribute('data-animation'));   // it was a layer of its own: its members lay inside it
        children = Array.from(box.children).filter(child => !child.matches('style, script'));
        children.forEach(child => {
          if (editorCanvas.isFree(child)) {
            // its middle, turned with the group around the group's middle, then back to its corner; its own angle plus the group's
            const w = child.offsetWidth, h = child.offsetHeight;
            const cx = editorCanvas.freeValue(child, '--x') + w / 2 - middle.x, cy = editorCanvas.freeValue(child, '--y') + h / 2 - middle.y;
            child.style.setProperty('--x', Math.round(left + middle.x + cx * cos - cy * sin - w / 2) + 'px');
            child.style.setProperty('--y', Math.round(top + middle.y + cx * sin + cy * cos - h / 2) + 'px');
            if (turn) { const angle = (((parseFloat(child.style.rotate) || 0) + turn) % 360 + 540) % 360 - 180; child.style.rotate = angle ? angle + 'deg' : ''; }
          }
          // a member appears no earlier than the group did (the later of the two wins), the way the group appeared
          if (!child.hasAttribute('data-animation')) {
            const ownStep = Number(child.getAttribute('data-reveal-step')) || 0;
            if (step) {
              if (step >= ownStep) {   // the group's click decides: its effect, speed and easing too
                child.classList.remove('reveal');
                child.style.removeProperty('--order');
                child.setAttribute('data-reveal-step', step);
                if (effect && editorCanvas.effectFits(child, effect)) child.setAttribute('data-reveal-effect', effect); else child.removeAttribute('data-reveal-effect');
                if (speed) editorLayers.setSpeed(child, speed);
                if (ease) editorLayers.setEase(child, ease);
              }
            } else if (order !== null && !ownStep) {   // with the slide: the later of the two orders
              const ownOrder = child.classList.contains('reveal') ? (parseFloat(child.style.getPropertyValue('--order')) || 0) : -1;
              child.classList.add('reveal');
              child.style.setProperty('--order', Math.max(order, ownOrder));
              if (speed && !editorLayers.speedOf(child)) editorLayers.setSpeed(child, speed);
            }
          }
          // a group that was a layer of its own (turned, To the front, animated) kept its members inside it: they take its layer
          if (ownLayer) { if (layer) child.style.zIndex = layer; else child.style.removeProperty('z-index'); }
          else if (layer && !child.style.zIndex) child.style.zIndex = layer;
          if (!child.getAttribute('style')) child.removeAttribute('style');
          box.before(child);
        });
        box.remove();
        editorCanvas.selected = children[0] || null;
        this.group = children.length > 1 ? children : [];   // they stay selected together
      }, { rerender: true });
      editor.nextLabel = null;
      if (lost) showToast(ui('editor.ungroupLost'));
    },

    /* ---- Stagger: several elements one after another, a fixed time apart ---- */
    /** how: 'forward' (as you read them), 'reverse' or 'middle' (from the middle outwards). Own animations: their delay;
        a click effect: its transition-delay; rising in with the slide: their order (the slide's pace). One undo step. */
    staggerGroup(how) {
      if (this.group.length < 2) { showToast(ui('editor.staggerNeedsTwo')); return; }
      if (editorLayers.refuses(this.group)) return;
      let items = this.readingOrder(this.group.slice());
      if (how === 'reverse') items.reverse();
      if (how === 'random') for (let index = items.length - 1; index > 0; index--) { const other = Math.floor(Math.random() * (index + 1)); [items[index], items[other]] = [items[other], items[index]]; }   // shuffled once: the file keeps that order
      if (how === 'middle') {
        const boxes = items.map(item => editorCanvas.boxInStage(item));
        const middle = { x: (Math.min(...boxes.map(b => b.left)) + Math.max(...boxes.map(b => b.left + b.width))) / 2, y: (Math.min(...boxes.map(b => b.top)) + Math.max(...boxes.map(b => b.top + b.height))) / 2 };
        const distance = item => { const b = editorCanvas.boxInStage(item); return Math.hypot(b.left + b.width / 2 - middle.x, b.top + b.height / 2 - middle.y); };
        items = items.slice().sort((a, b) => distance(a) - distance(b));
      }
      const ms = clamp(Math.round(Number(this.staggerStep ?? CONFIG.editor.staggerMs)), 0, 5000);
      const definitions = editor.animations();
      const own = item => { const name = item.getAttribute('data-animation'); return name && definitions[name] && editor.model.querySelectorAll('[data-animation="' + CSS.escape(name) + '"]').length === 1 ? definitions[name] : null; };
      const shared = items.filter(item => item.hasAttribute('data-animation') && !own(item)).length;
      const firstDelay = Math.min(...items.map(item => (own(item) ? Number(own(item).delay) || 0 : Infinity)).concat([Infinity]));
      const base = Number.isFinite(firstDelay) ? firstDelay : 0;
      editor.nextLabel = ui('editor.historyStagger');
      // with the slide: from the first order they had (not before the slide's other items); on a click: counted per click
      const slideItems = items.filter(item => !item.hasAttribute('data-animation') && !item.hasAttribute('data-reveal-step'));
      const orders = slideItems.filter(item => item.classList.contains('reveal')).map(item => parseFloat(item.style.getPropertyValue('--order')) || 0);
      let slideOrder = orders.length ? Math.min(...orders) : editorCanvas.nextOrder();
      const perClick = new Map();
      editorCanvas.change(() => {
        items.forEach((item, index) => {
          const definition = own(item);
          if (definition) definition.delay = Math.round(base + index * ms);
          else if (item.hasAttribute('data-animation')) return;   // shared with others: left as it is
          else if (item.hasAttribute('data-reveal-step')) {
            const step = item.getAttribute('data-reveal-step'), count = perClick.get(step) || 0;
            perClick.set(step, count + 1);
            if (count) item.style.transitionDelay = count * ms + 'ms'; else item.style.removeProperty('transition-delay');
          } else { item.classList.add('reveal'); item.style.setProperty('--order', Math.min(40, slideOrder++)); }   // with the slide: one after another at the slide's pace
          if (!item.getAttribute('style')) item.removeAttribute('style');
        });
        editor.saveAnimations(definitions);
      }, { rerender: true });
      editor.nextLabel = null;
      if (shared) showToast(ui('editor.staggerShared', { count: shared }));
    },

    /** The group in reading order: top to bottom, and left to right on about the same line. */
    readingOrder(list) {
      const boxes = new Map(list.map(item => [item, editorCanvas.boxInStage(item)]));
      return list.slice().sort((a, b) => {
        const boxA = boxes.get(a), boxB = boxes.get(b);
        return Math.abs(boxA.top - boxB.top) > 24 ? boxA.top - boxB.top : boxA.left - boxB.left;
      });
    },
    /** How the group appears, in reading order: one after another with the slide, each on its own click
        (after the clicks the slide has), or all together on one new click. */
    appearGroup(mode) {
      if (this.group.length < 2) return;
      const members = this.readingOrder(this.group.filter(item => !item.hasAttribute('data-animation')));   // their own animation decides for those
      const skipped = this.group.length - members.length;
      if (!members.length) { showToast(ui('editor.groupAppearSkipped', { count: skipped })); return; }
      const scene = editorCanvas.scene;
      const stepOf = node => revealStepOf(node) || playStepOf(node);
      const others = Array.from(scene.querySelectorAll('[data-reveal-step], [data-play-step]')).filter(node => !members.some(member => member === node || member.contains(node) || node.contains(member)));   // (not a block they sit in: its click stays)
      // on clicks: where the group's first click was (the later clicks of the slide move up to make room), else after the slide's own clicks
      const held = members.map(member => revealStepOf(member)).filter(Boolean);
      const first = held.length ? Math.min(...held) : Math.max(ownStepsOf(scene), 0, ...others.map(stepOf)) + 1;
      const needed = mode === 'clicks' ? members.length : 1;
      const orders = members.filter(member => member.classList.contains('reveal')).map(member => parseFloat(member.style.getPropertyValue('--order')) || 0);
      const firstOrder = orders.length ? Math.min(...orders) : editorCanvas.nextOrder();
      editorCanvas.change(() => {
        if (mode !== 'sequence' && held.length) {
          // the later clicks move up to make room, their speaker-note lines with them
          const moves = new Map();   // a member's old click -> its new click (its speaker-note line goes along)
          members.forEach((member, index) => { const step = revealStepOf(member); if (step && !moves.has(step)) moves.set(step, mode === 'clicks' ? first + index : first); });
          others.filter(node => stepOf(node) >= first).forEach(node => node.setAttribute(node.hasAttribute('data-reveal-step') ? 'data-reveal-step' : 'data-play-step', stepOf(node) + needed));
          scene.querySelectorAll('.speaker-notes [data-note-step]').forEach(line => {
            const step = parseInt(line.getAttribute('data-note-step'), 10) || 0;
            if (moves.has(step)) line.setAttribute('data-note-step', moves.get(step));
            else if (step >= first) line.setAttribute('data-note-step', step + needed);
          });
        }
        members.forEach((member, index) => {
          if (mode === 'sequence') {
            editorCanvas.setAppear(member, 'slide');
            member.style.setProperty('--order', clamp(firstOrder + index, 0, 40));
          } else {
            editorCanvas.setAppear(member, 'click');
            member.setAttribute('data-reveal-step', clamp(mode === 'clicks' ? first + index : first, 1, 40));
          }
        });
        this.closeClickGaps(scene);
      });
      showToast(skipped ? ui('editor.groupAppearSkipped', { count: skipped }) : ui('editor.groupAppearDone'));
    },

    /** Renumbers the clicks of a slide 1, 2, 3, ... without empty clicks in between (not on a slide whose script
        counts its own steps, data-steps); speaker-note lines keep pointing at the same moment. */
    closeClickGaps(scene) {
      if (ownStepsOf(scene)) return;
      const items = Array.from(scene.querySelectorAll('[data-reveal-step], [data-play-step]')).filter(node => !node.closest('.speaker-notes'));
      const attributeOf = node => (node.hasAttribute('data-reveal-step') ? 'data-reveal-step' : 'data-play-step');
      const used = Array.from(new Set(items.map(node => parseInt(node.getAttribute(attributeOf(node)), 10) || 0).filter(step => step > 0))).sort((a, b) => a - b);
      const rank = step => used.filter(value => value <= step).length;   // 1, 2, 3, ... for the clicks in use
      if (used.every((step, index) => step === index + 1)) return;
      items.forEach(node => { const step = parseInt(node.getAttribute(attributeOf(node)), 10) || 0; if (step > 0) node.setAttribute(attributeOf(node), rank(step)); });
      scene.querySelectorAll('.speaker-notes [data-note-step]').forEach(line => { const step = parseInt(line.getAttribute('data-note-step'), 10) || 0; if (step > 0) line.setAttribute('data-note-step', Math.max(1, rank(step))); });
    },

    /* ---- Zoom ---- */
    /** Zooms the canvas (1: the slide fits; up to 4) and keeps the point under `point` (or the middle) in place, as far
        as the scroll bars allow (a direction in which the slide still fits stays centred). */
    /** Shift+2: zoomed in on the selection (all of a Shift+click group), in the middle of the canvas; nothing selected: the whole slide. */
    zoomToSelection() {
      const members = this.group.length > 1 ? this.group : editorCanvas.selected ? [editorCanvas.selected] : [];
      const area = editor.element.querySelector('.editor-canvas-scroll');
      if (!members.length || !area) { this.setZoom(1); return; }
      const union = () => members.map(item => item.getBoundingClientRect()).reduce((box, r) => ({ left: Math.min(box.left, r.left), top: Math.min(box.top, r.top), right: Math.max(box.right, r.right), bottom: Math.max(box.bottom, r.bottom) }),
        { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
      const box = union(), scale = editorCanvas.scale || 1, base = scale / (editorCanvas.zoom || 1);
      const width = Math.max(8, (box.right - box.left) / scale), height = Math.max(8, (box.bottom - box.top) / scale);   // in slide px
      const margin = CONFIG.editor.zoomToSelectionMargin;
      this.setZoom(Math.min((area.clientWidth - 2 * margin) / (width * base), (area.clientHeight - 2 * margin) / (height * base)), { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 });
      const after = union(), view = area.getBoundingClientRect();   // then its middle in the middle of the canvas
      area.scrollLeft += (after.left + after.right) / 2 - (view.left + area.clientWidth / 2);
      area.scrollTop += (after.top + after.bottom) / 2 - (view.top + area.clientHeight / 2);
      editorCanvas.drawSelection();
    },
    setZoom(zoom, point) {
      const area = editor.element.querySelector('.editor-canvas-scroll');
      const stage = editorCanvas.stageElement;
      if (!area || !stage) return;
      const rect = area.getBoundingClientRect();
      const at = point || { x: rect.left + area.clientWidth / 2, y: rect.top + area.clientHeight / 2 };
      const before = stage.getBoundingClientRect(), oldScale = editorCanvas.scale || 1;
      const spot = { x: (at.x - before.left) / oldScale, y: (at.y - before.top) / oldScale };   // the slide point under `at`
      const next = clamp(zoom, 1, 4);
      editorCanvas.zoom = next < 1.02 && next < editorCanvas.zoom ? 1 : next;   // not rounded: the small steps of a pinch add up
      editorCanvas.fit();
      const after = stage.getBoundingClientRect();
      area.scrollLeft += after.left + spot.x * editorCanvas.scale - at.x;
      area.scrollTop += after.top + spot.y * editorCanvas.scale - at.y;
      if (!editorLayers.canScroll()) editorLayers.setSpace(false);   // nothing to pan any more
    },
    /** The zoom buttons: the size of the slide on screen (100% = real size), − only when zoomed in. */
    showZoom() {
      const bar = editor.element && editor.element.querySelector('.editor-zoom');
      if (!bar) return;
      bar.querySelector('.editor-zoom-level').textContent = Math.round(editorCanvas.scale * 100) + '%';
      bar.querySelector('[data-action="zoom-out"]').disabled = editorCanvas.zoom <= 1;
      bar.querySelector('[data-action="zoom-in"]').disabled = editorCanvas.zoom >= 4;
      editorCanvas.stageElement.closest('.editor-canvas').classList.toggle('is-zoomed', editorCanvas.zoom > 1);
    },

    /* ---- Pick a colour from the screen (Chrome / Edge: EyeDropper) ---- */
    pickColour(apply) {
      if (!window.EyeDropper || this.pickingColour) return;
      this.pickingColour = true;   // Esc cancels the picker: it must not also close the editor (editor.onKeyDown)
      new window.EyeDropper().open()
        .then(result => runSafely('editor: pick colour', () => apply(result.sRGBHex)))
        .catch(() => { /* cancelled */ })
        .finally(() => setTimeout(() => { this.pickingColour = false; }, 150));
    },

    /* ---- Timeline: drag a bar "with the slide" earlier or later ---- */
    /** The time between items that rise in one after another on this slide (ms). */
    staggerMs() {
      const scene = this.timingProbe && this.timingProbe.scene;
      const value = getComputedStyle(scene || root).getPropertyValue('--reveal-stagger').trim();
      const ms = /ms$/.test(value) ? parseFloat(value) : (parseFloat(value) || 0) * 1000;
      return ms > 0 ? ms : 130;
    },
    /* ---- Dragging a list row (an animation row by its grip, a Layers row): one helper, one look ---- */
    /** A copy of the row lifts and follows the pointer, a line shows where the row lands, and the copy settles into the line.
        Esc cancels; a press that does not move is a click. `where(y)` says for the pointer's height where the row would land:
        { top (the line's offsetTop in the row's offsetParent), depth, apply } or null where it cannot land. */
    dragRow(event, row, where) {
      const box = row.offsetParent, rect = row.getBoundingClientRect(), startY = event.clientY;
      let ghost = null, line = null, spot = null;
      const move = e => {
        if (!ghost) {
          if (Math.abs(e.clientY - startY) < 5) return;
          ghost = row.cloneNode(true);
          ghost.classList.add('row-ghost');
          Object.assign(ghost.style, { left: rect.left + 'px', width: rect.width + 'px' });
          line = document.createElement('i');
          line.className = 'row-drop';
          box.append(line);
          editor.element.append(ghost);
          row.classList.add('is-lifted');
        }
        ghost.style.top = rect.top + e.clientY - startY + 'px';
        spot = where(e.clientY);
        line.hidden = !spot;
        if (spot) { line.style.top = spot.top - 1 + 'px'; line.style.setProperty('--depth', spot.depth || 0); }
      };
      const end = e => {
        ['pointermove', 'pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, type === 'pointermove' ? move : end, true));
        window.removeEventListener('keydown', escape, true);
        if (!ghost) return;
        const stop = click => click.stopPropagation();   // (the click that follows the drop is not a selection)
        window.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', stop, true), 0);
        const done = () => { ghost.remove(); line.remove(); row.classList.remove('is-lifted'); };
        if (e.type !== 'pointerup' || !spot) { done(); return; }
        ghost.classList.add('is-settling');   // glides into the line, then the change is made
        ghost.style.top = box.getBoundingClientRect().top + spot.top - ghost.offsetHeight / 2 + 'px';
        const { apply } = spot;
        setTimeout(() => { done(); apply(); }, CONFIG.editor.rowSettleMs);
      };
      const escape = e => { if (e.key === 'Escape') { e.stopPropagation(); end(e); } };
      window.addEventListener('pointermove', move, true);
      window.addEventListener('pointerup', end, true);
      window.addEventListener('pointercancel', end, true);
      window.addEventListener('keydown', escape, true);
    },
    /** The grip of a row "with the slide": drag it up or down (one undo step, as ▲ ▼). */
    startRowDrag(event, grip) {
      event.preventDefault();
      const row = grip.closest('.anim-row');
      const rows = Array.from(row.closest('.anim-card').querySelectorAll('.anim-row')).filter(item => item.querySelector(':scope > .anim-grip'));   // (the ones whose order can change, as shown)
      this.dragRow(event, row, y => {
        const others = rows.filter(item => item !== row), at = others.findIndex(item => { const box = item.getBoundingClientRect(); return y < box.top + box.height / 2; });
        const index = at < 0 ? others.length : at;
        if (index === rows.indexOf(row)) return null;
        const last = others[others.length - 1];
        return { top: index < others.length ? others[index].offsetTop : last.offsetTop + last.offsetHeight, apply: () => {
          const paths = others.map(item => item.dataset.path);
          paths.splice(index, 0, row.dataset.path);
          if (this.playStep >= 0) this.stopPlaying();   // a new still canvas: find the elements in it
          const list = paths.map(path => editorCanvas.elementAtPath(path.split('/').filter(Boolean).map(Number)));
          if (list.every(Boolean)) this.writeOrder(list); else editor.renderPanel();
        } };
      });
    },
    startTimelineDrag(event) {
      const grip = event.target.closest('.anim-grip');
      if (grip && event.button === 0) { this.startRowDrag(event, grip); return; }
      const bar = event.target.closest('.anim-track.is-draggable .anim-bar');
      if (!bar || event.button !== 0) return;
      event.preventDefault();
      const track = bar.parentElement, row = track.closest('.anim-row');
      const kind = track.dataset.drag, total = Number(track.dataset.total) || 1000, width = track.clientWidth || 1;
      const start = Number(track.dataset.start) || 0, order = Number(track.dataset.order) || 0, stagger = Number(track.dataset.stagger) || 130;
      const left = parseFloat(bar.style.left) || 0, x = event.clientX;
      const input = row.querySelector('input[data-tool-field]');
      const label = row.querySelector('.anim-action');
      let value = kind === 'order' ? order : start;
      // the other bars on the same timeline (between the same headings): their starts and ends pull this one's start
      const marks = [];
      const collect = other => {
        const otherTrack = other.matches && other.matches('.anim-row') && other !== row && other.querySelector('.anim-track');
        if (!otherTrack) return;
        const from = Number(otherTrack.dataset.from) || 0, length = otherTrack.dataset.length === '' ? null : Number(otherTrack.dataset.length) || 0;   // its real timing (a short bar is drawn wider)
        const name = (other.querySelector('.anim-label') || {}).textContent || '';
        marks.push({ at: from, text: ui('editor.snapStartOf', { label: name }) });
        if (length !== null) marks.push({ at: from + length, text: ui('editor.snapEndOf', { label: name }) });   // (a loop has no end)
      };
      for (let other = row.previousElementSibling; other && !other.matches('h4'); other = other.previousElementSibling) collect(other);
      for (let other = row.nextElementSibling; other && !other.matches('h4'); other = other.nextElementSibling) collect(other);
      const reach = Math.min(CONFIG.editor.barPullPx / width * total, CONFIG.editor.barPullMs);   // a few px on the track, never far in time (a narrow track)
      let snappedTo = '';
      row.classList.add('is-dragging');
      try { bar.setPointerCapture(event.pointerId); } catch (e) { /* the pointer is gone */ }
      const onMove = moveEvent => {
        const ms = (moveEvent.clientX - x) / width * total;
        const near = kind === 'delay' && !moveEvent.altKey ? marks.filter(mark => Math.abs(mark.at - (start + ms)) < reach).sort((a, b) => Math.abs(a.at - start - ms) - Math.abs(b.at - start - ms))[0] : null;   // Alt: no pull
        snappedTo = near ? near.text : '';
        value = kind === 'order' ? clamp(Math.round(order + ms / stagger), 0, 40) : near ? clamp(near.at, 0, 20000) : clamp(Math.round((start + ms) / 50) * 50, 0, 20000);
        const moved = kind === 'order' ? (value - order) * stagger : value - start;
        bar.style.left = clamp(left + 100 * moved / total, 0, 100 - (parseFloat(bar.style.width) || 0)) + '%';   // stays on its track
        if (input) input.value = value;
        label.textContent = kind === 'order' ? ui('editor.dragOrder', { order: value }) : ui('editor.dragDelay', { ms: value }) + (snappedTo ? ' = ' + snappedTo : '');
        row.classList.toggle('is-snapped', !!snappedTo);
      };
      const onUp = upEvent => {
        bar.removeEventListener('pointermove', onMove);
        bar.removeEventListener('pointerup', onUp);
        bar.removeEventListener('pointercancel', onUp);
        row.classList.remove('is-dragging', 'is-snapped');
        // cancelled (e.g. a touch that became a scroll), or nothing changed: the panel shows the old timing again
        if (upEvent.type === 'pointercancel' || !bar.isConnected || value === (kind === 'order' ? order : start)) { editor.renderPanel(); return; }
        if (this.playStep >= 0) this.stopPlaying();   // a new still canvas: find the element in it
        const element = editorCanvas.elementAtPath(track.dataset.path.split('/').filter(Boolean).map(Number));
        if (!element) { editor.renderPanel(); return; }
        if (kind === 'order') { editorCanvas.change(() => element.style.setProperty('--order', value), { rerender: true }); return; }
        const definitions = editor.animations();
        const definition = definitions[element.getAttribute('data-animation')];
        if (!definition) { editor.renderPanel(); return; }
        editor.record();
        definition.delay = value;
        editor.saveAnimations(definitions);
        editor.changed(editor.selected);
        editor.renderPanel();
      };
      bar.addEventListener('pointermove', onMove);
      bar.addEventListener('pointerup', onUp);
      bar.addEventListener('pointercancel', onUp);
    },

    /* ---- Right-click menu on the slide ---- */
    openMenu(event) {
      if (!editorCanvas.scene || !editorCanvas.scene.contains(event.target)) return;
      // the text that had the keyboard before this right-click (a right-click focuses the text first); from the keyboard (menu key, Shift+F10): the text that has it now
      const fromPointer = Date.now() - (this.pointerDownAt || 0) < 2000;   // on Windows the menu event comes at the button's release
      const typing = fromPointer ? this.focusBeforePointer : document.activeElement;
      this.pointerDownAt = 0;
      if (typing && typing.isContentEditable && typing.contains(event.target)) return;   // in the text you type: spelling suggestions, paste text
      event.preventDefault();
      if (this.playStep >= 0) { this.stopPlaying(); return; }
      if (editorCanvas.isEmptySpot(event.target)) { this.openAddHereMenu(event, fromPointer); return; }
      const block = editorCanvas.blockOf(event.target);
      if (!block) return;
      if (!this.group.includes(block)) { this.group = []; this.drawGroup(); if (block !== editorCanvas.selected) editorCanvas.selectElement(block); }
      const free = editorCanvas.isFree(block), locked = editorLayers.isLocked(block);
      const item = (action, label, enabled) => '<button role="menuitem" data-menu="' + action + '"' + (enabled === false ? ' disabled' : '') + '>' + escapeHtml(ui(label)) + '</button>';
      const menu = this.menu || (this.menu = Object.assign(document.createElement('div'), { className: 'editor-menu' }));
      menu.setAttribute('role', 'menu');
      menu.innerHTML = item('copy', 'editor.menuCopy') + item('cut', 'editor.menuCut') + item('paste', 'editor.menuPaste', !!this.clipboardItem()) +
        item('duplicate', 'editor.menuDuplicate') + item('delete', 'editor.menuDelete') + '<hr>' +
        item('select-like', 'editor.menuSelectLike', editorCanvas.isFree(block) && !block.parentElement.closest('.is-free')) + item('parent', 'editor.menuParent', block.parentElement !== editorCanvas.scene) + item('free', free ? 'editor.menuFixed' : 'editor.menuFree', !locked) +
        (free ? item('front', 'editor.menuFront') + item('back', 'editor.menuBack') : '') + '<hr>' +
        item('copy-style', 'editor.menuCopyStyle') + item('paste-style', 'editor.menuPasteStyle', !!editorLayers.copiedStyle) + item('lock', block.hasAttribute('data-editor-locked') ? 'editor.menuUnlock' : 'editor.menuLock') + '<hr>' +
        item('animations', 'editor.menuAnimations') + item('layers', 'editor.menuLayers') + '<hr>' + item('comment', 'editor.menuComment') +
        (editorCanvas.kindOf(block) === 'image' ? item('crop', 'editor.menuCrop') : '');
      editor.element.appendChild(menu);
      menu.hidden = false;
      const width = 220, height = menu.offsetHeight;
      menu.style.left = Math.min(event.clientX, window.innerWidth - width - 8) + 'px';
      menu.style.top = Math.min(event.clientY, window.innerHeight - height - 8) + 'px';
      fitMenuOnScreen(menu);   // (taller than the window: it scrolls)
      const first = menu.querySelector('button:not([disabled])');
      if (first) first.focus();
    },
    /** Copy from the menu: the system clipboard gets the same marker as with Ctrl+C, so a later Ctrl+V pastes
        this element and not whatever was copied before in another app. */
    markSystemClipboard(label) {
      const item = this.clipboardItem();
      const text = CLIPBOARD_MARK + (label || (item && item.label) || '');
      const helper = document.createElement('textarea');   // a copy command needs a selection: a hidden field with the marker
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.cssText = 'position: fixed; left: -9999px; top: 0; opacity: 0;';
      editor.element.appendChild(helper);
      helper.select();
      try { document.execCommand('copy'); } catch (e) { /* the clipboard cannot be written here */ }
      helper.remove();
    },
    /** Keys while the menu is open: arrows, Home and End move through it, Esc and Tab close it, Enter and Space
        press the button; nothing reaches the slide. True when the menu was open. */
    onMenuKey(event) {
      if (!this.menu || this.menu.hidden) return false;
      const items = Array.from(this.menu.querySelectorAll('button:not([disabled])'));
      const index = items.indexOf(document.activeElement);
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        if (items[next]) items[next].focus();
      } else if (event.key === 'Enter' || event.key === ' ') {
        // the focused button does it (its click)
      } else {
        event.preventDefault();
        this.closeMenu();
      }
      return true;
    },
    /** True when the menu was open. */
    closeMenu() {
      if (!this.menu || this.menu.hidden) return false;
      this.menu.hidden = true;
      return true;
    },
    /** Right-click on an empty spot: a text box or shape there, or paste. */
    openAddHereMenu(event, fromPointer) {
      this.group = []; this.drawGroup();
      editorCanvas.selectElement(null);
      this.menuPoint = fromPointer ? editorCanvas.stagePoint(event) : null;   // from the keyboard: in the middle
      const menu = this.menu || (this.menu = Object.assign(document.createElement('div'), { className: 'editor-menu' }));
      menu.setAttribute('role', 'menu');
      const item = (action, label, enabled) => '<button role="menuitem" data-menu="' + action + '"' + (enabled === false ? ' disabled' : '') + '>' + escapeHtml(ui(label)) + '</button>';
      menu.innerHTML = '<p class="editor-menu-heading">' + escapeHtml(ui('editor.addHere')) + '</p>' +
        FREE_TEXTS.concat(Object.keys(SHAPES)).map(kind => item('here-' + kind, 'editor.block' + kind.replace(/^./, c => c.toUpperCase()))).join('') + '<hr>' +
        item('paste', 'editor.menuPaste', !!this.clipboardItem()) + item('select-all', 'editor.menuSelectAll');
      editor.element.appendChild(menu);
      menu.hidden = false;
      const width = 220, height = menu.offsetHeight;
      menu.style.left = Math.min(event.clientX, window.innerWidth - width - 8) + 'px';
      menu.style.top = Math.max(8, Math.min(event.clientY, window.innerHeight - height - 8)) + 'px';
      fitMenuOnScreen(menu);   // (taller than the window: it scrolls)
      const first = menu.querySelector('button:not([disabled])');
      if (first) first.focus();
    },
    runMenu(action) {
      this.closeMenu();
      if (action.startsWith('here-')) { runSafely('editor menu: ' + action, () => editorCanvas.insertBlock(action.slice(5), this.menuPoint)); return; }
      const element = editorCanvas.selected;
      const actions = {
        copy: () => { this.copy(false); this.markSystemClipboard(this.lastCopyLabel); }, cut: () => { this.copy(true); this.markSystemClipboard(this.lastCopyLabel); },
        paste: () => this.paste(),
        duplicate: () => editorCanvas.runAction('duplicate'),
        delete: () => (this.group.length > 1 ? this.deleteGroup() : editorCanvas.runAction('delete')),
        parent: () => editorCanvas.runAction('parent'),
        'select-all': () => this.selectAll(), 'select-like': () => { if (element) this.selectAll(element); },
        free: () => { if (element && !editorLayers.refuses([element])) { const freeing = !editorCanvas.isFree(element); editorCanvas.change(() => editorCanvas.setFree(element, freeing), { rerender: true }); if (freeing && element.parentElement !== editorCanvas.scene) showToast(ui('editor.freeLeavesLayout')); } },
        front: () => this.runAction('to-front'), back: () => this.runAction('to-back'),
        animations: () => { editor.panelTab = 'animations'; editor.renderPanel(); },
        layers: () => { editor.panelTab = 'layers'; editor.renderPanel(); },
        comment: () => this.openComment(element),
        crop: () => this.runAction('crop-image'),
        'copy-style': () => editorLayers.copyStyle(), 'paste-style': () => editorLayers.pasteStyle(),
        lock: () => { if (element) editorLayers.toggle(element, 'data-editor-locked'); },   // unlock: in the Layers tab (a locked element takes no clicks)
      };
      if (actions[action]) runSafely('editor menu: ' + action, actions[action]);
    },

    /* ---- Find and replace (Presentation tab) ---- */
    findReplaceHtml() {
      return '<h4 data-ui="editor.sectionFind"></h4>' +
        '<div class="editor-row">' + editor.field('editor.find', '<input data-find-field="find" value="' + escapeHtml(this.findText || '') + '">') +
        editor.field('editor.replaceWith', '<input data-find-field="replace" value="' + escapeHtml(this.replaceText || '') + '">') + '</div>' +
        '<label class="editor-check"><input type="checkbox" data-find-field="notes"' + (this.findNotes ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.findNotes')) + '</span></label>' +
        '<label class="editor-check"><input type="checkbox" data-find-field="case"' + (this.findCase ? ' checked' : '') + '><span>' + escapeHtml(ui('editor.matchCase')) + '</span></label>' +
        '<div class="editor-buttons"><button data-action="find-count" data-ui="editor.findCount"></button><button data-action="replace-all" data-ui="editor.replaceAll"></button></div>';
    },
    /** Counts (or replaces) the words in every slide: texts, chapter titles, image descriptions, read-out titles. */
    findAndReplace(replace) {
      const body = editor.element.querySelector('.editor-panel-body');
      const value = name => { const field = body.querySelector('[data-find-field="' + name + '"]'); return field ? (field.type === 'checkbox' ? field.checked : field.value) : ''; };
      this.findText = value('find'); this.replaceText = value('replace'); this.findNotes = value('notes'); this.findCase = value('case');
      if (!this.findText) { showToast(ui('editor.findEmpty')); return; }
      const pattern = new RegExp(this.findText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + (this.findCase ? '' : 'i'));
      let count = 0;
      const slides = new Set();
      const visit = (scene, apply) => {
        const walker = editor.model.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        nodes.forEach(node => {
          const parent = node.parentElement;
          if (!parent || parent.closest('script, style, svg, .count-up, .break-timer time, .qr-code, [data-no-edit]') || (!this.findNotes && parent.closest('.speaker-notes'))) return;   // numbers and drawings a script makes stay as they are
          const found = (node.nodeValue.match(pattern) || []).length;
          if (!found) return;
          count += found; slides.add(scene);
          if (apply) node.nodeValue = node.nodeValue.replace(pattern, () => this.replaceText);
        });
        // the chapter title and image descriptions
        const describes = element => element.getAttribute('role') === 'img';   // a picture's description
        [scene].concat(Array.from(scene.querySelectorAll('[alt], [role="img"][aria-label]'))).forEach(element => ['data-title', 'alt', 'aria-label'].forEach(name => {
          const text = element.getAttribute(name);
          if (!text || (name === 'data-title' && element !== scene) || (name === 'aria-label' && !describes(element))) return;
          const found = (text.match(pattern) || []).length;
          if (!found) return;
          count += found; slides.add(scene);
          if (apply) element.setAttribute(name, text.replace(pattern, () => this.replaceText));
        }));
        // a title made of separate letters ("IDEA") is read out by its aria-label: it follows the letters, as in cleanCopy
        if (apply) scene.querySelectorAll('h1[aria-label], h2[aria-label]').forEach(title => {
          if (!title.hasAttribute('data-edit-attr') && title.textContent.trim()) title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
        });
      };
      editor.modelScenes().forEach(scene => visit(scene, false));
      if (!count) { showToast(ui('editor.nothingFound')); return; }
      const plural = slides.size === 1 ? 'One' : '';   // "on 1 slide" / "on 3 slides"
      if (!replace) { showToast(ui('editor.foundCount' + plural, { count, slides: slides.size })); return; }
      const found = { count, slides: slides.size };
      editorCanvas.finishTyping();
      editor.edit(() => { slides.forEach(scene => { visit(scene, true); editor.changedNodes.add(scene); }); });
      showToast(ui('editor.replacedCount' + plural, found));
    },
  };
