//@ Section 19: editorTools methods for groups, stagger, zoom, the colour picker, timeline drag and dragging list rows.
//@ inside: const editorTools = { ... } (from 19-tools-arrange)
//@ uses: showToast, ui, editor, editorCanvas, editorLayers, clamp, CONFIG, revealStepOf, playStepOf, ownStepsOf, stage, runSafely, root (from 03c-interface, 04-texts, 17-editor-core-editor, 18-editor-canvas, 20-editor-extras, 03-helpers, 01-config, 07-components-media, 02-state)
//@ where: editor-only
    /* ---- Groups (Ctrl+G): elements placed freely together in one box that moves, turns and animates as one ---- */
    /** Place freely for the whole selection: the ones in the layout are placed where they are (one undo step); with none left in the layout, all go back into it. */
    freeSelection() {
      const layout = editorCanvas.groupLayoutMembers();
      const back = layout.length ? [] : this.frames().filter(item => editorCanvas.isFree(item) && !editorLayers.isLocked(item) && !item.hasAttribute('data-group') && !item.closest('[data-group]'));
      const targets = layout.length ? layout : back;
      if (!targets.length) { showToast(ui('editor.freeAllNone')); return; }
      if (editorLayers.refuses(targets)) return;
      editor.nextLabel = ui(layout.length ? 'editor.historyFreeAll' : 'editor.historyFixedAll');
      editorCanvas.change(() => { if (layout.length) editorCanvas.freeTogether(layout); else back.forEach(item => editorCanvas.setFree(item, false)); }, { rerender: true });
      editor.nextLabel = null;
      showToast(ui(layout.length === 1 ? 'editor.freeAllDoneOne' : layout.length ? 'editor.freeAllDone' : 'editor.fixedAllDone', { count: targets.length }));
    },
    /** Why several selected elements cannot be lined up, spread or sized together ('' when at least two are placed freely). */
    alignReason() { return this.freeMembers().length >= 2 ? '' : ui('editor.alignNeedsTwoFree'); },
    groupSelection() {
      const members = this.group.length > 1 ? this.inDocumentOrder(this.group) : [];
      if (members.length < 2) { showToast(ui('editor.groupNeedsTwo')); return; }
      const layout = members.filter(member => !editorCanvas.isFree(member)), movable = editorCanvas.groupLayoutMembers();   // (members still in the layout are placed freely first, in the same undo step)
      if (layout.some(member => !movable.includes(member))) { showToast(ui('editor.groupOnlyFree')); return; }
      const parent = members[0].parentElement;
      if (members.some(member => member.parentElement !== parent)) { showToast(ui('editor.groupSameParent')); return; }
      if (editorLayers.refuses(members)) return;
      editor.nextLabel = ui('editor.historyGroup');
      editorCanvas.change(() => {
        if (layout.length) editorCanvas.freeTogether(layout);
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
      if (editorLayers.refuses([box, ...box.querySelectorAll('[data-editor-locked]')])) return;   // (a locked element inside would move)
      const lost = box.hasAttribute('data-animation') || box.hasAttribute('data-morph') || box.hasAttribute('data-css');   // its own animation, morph or rules (a turn, a layer and how it appears go to its members)
      editor.nextLabel = ui('editor.historyUngroup');
      let children = [];
      editorCanvas.change(() => {
        // how the group appeared (with the slide, or on a click with its effect, speed and easing) and its layer
        const order = box.classList.contains('reveal') ? (parseFloat(box.style.getPropertyValue('--order')) || 0) : null;
        const step = Number(box.getAttribute('data-reveal-step')) || 0, effect = box.getAttribute('data-reveal-effect');
        const speed = editorLayers.speedOf(box), ease = editorLayers.easeOf(box), layer = box.style.zIndex;
        children = Array.from(box.children).filter(child => !child.matches('style, script'));
        children.forEach(child => {
          if (editorCanvas.isFree(child)) {
            // counted from the slide's box again, turned as the group was; its own angle plus the group's
            const out = editorCanvas.outOfGroup(box, editorCanvas.freeValue(child, '--x'), editorCanvas.freeValue(child, '--y'), child.offsetWidth, child.offsetHeight);
            child.style.setProperty('--x', Math.round(out.x) + 'px');
            child.style.setProperty('--y', Math.round(out.y) + 'px');
            if (out.turn) child.style.rotate = editorCanvas.angleSum(child.style.rotate, out.turn);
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
          if (layer) child.style.zIndex = layer;   // a group on a layer of its own (To the front, To the back) kept its members inside it: they take it (else their own stays)
          if (!child.getAttribute('style')) child.removeAttribute('style');
          box.before(child);
        });
        if (children[0] && box.hasAttribute('data-editor-note')) editorLanguages.joinNotes(children[0], [box, children[0]]);   // (the group's comment stays)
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
          const definition = own(item) && editorMotion.ownDefinition(definitions, item, 'motion');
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
      if (shared) showToast(ui(shared === 1 ? 'editor.staggerSharedOne' : 'editor.staggerShared', { count: shared }));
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
      if (editorLayers.refuses(members)) return;
      const scene = editorCanvas.scene;
      const stepOf = node => Math.max(revealStepOf(node), playStepOf(node));
      const others = Array.from(scene.querySelectorAll('[data-reveal-step], [data-play-step]')).filter(node => !members.some(member => member === node || member.contains(node) || node.contains(member)));   // (not a block they sit in: its click stays)
      // on clicks: where the group's first click was (the later clicks of the slide move up to make room), else after the slide's own clicks
      const held = members.map(member => revealStepOf(member)).filter(Boolean);
      const first = held.length ? Math.min(...held) : Math.max(ownStepsOf(scene), 0, ...others.map(stepOf)) + 1;
      const needed = mode === 'clicks' ? members.length : 1;
      const orders = members.filter(member => member.classList.contains('reveal')).map(member => parseFloat(member.style.getPropertyValue('--order')) || 0);
      const firstOrder = orders.length ? Math.min(...orders) : editorCanvas.nextOrder();
      editorCanvas.change(() => {
        if (mode !== 'sequence' && held.length) {
          // the later clicks move up to make room, their speaker-note lines, narration times and cues with them
          const moves = new Map();   // a member's old click -> its new click (its speaker-note line goes along)
          members.forEach((member, index) => { const step = revealStepOf(member); if (step && !moves.has(step)) moves.set(step, mode === 'clicks' ? first + index : first); });
          others.forEach(node => ['data-reveal-step', 'data-play-step'].forEach(attribute => { const step = parseInt(node.getAttribute(attribute), 10) || 0; if (step >= first) node.setAttribute(attribute, step + needed); }));
          scene.querySelectorAll('.speaker-notes [data-note-step]').forEach(line => {
            const step = parseInt(line.getAttribute('data-note-step'), 10) || 0;
            if (moves.has(step)) line.setAttribute('data-note-step', moves.get(step));
            else if (step >= first) line.setAttribute('data-note-step', step + needed);
          });
          this.followClicks(scene, step => moves.get(step) || (step >= first ? step + needed : step));
        }
        members.forEach((member, index) => {
          // a video or sound that plays on a click stays as many clicks after its member as before
          const before = revealStepOf(member), media = [member, ...member.querySelectorAll('[data-play-step]')].filter(node => playStepOf(node));
          if (mode === 'sequence') {
            editorCanvas.setAppear(member, 'slide');
            member.style.setProperty('--order', clamp(firstOrder + index, 0, 40));
          } else {
            editorCanvas.setAppear(member, 'click');
            member.setAttribute('data-reveal-step', clamp(mode === 'clicks' ? first + index : first, 1, 40));
            media.forEach(node => {
              const play = playStepOf(node);
              if (before) node.setAttribute('data-play-step', clamp(revealStepOf(member) + Math.max(0, play - before), 1, 40));
              else node.setAttribute('data-play-step', clamp(Math.max(revealStepOf(member), held.length && play >= first ? play + needed : play), 1, 40));   // (it never plays before it shows)
            });
          }
        });
      });
      showToast(skipped ? ui('editor.groupAppearSkipped', { count: skipped }) : ui('editor.groupAppearDone'));
    },

    /** Renumbers the clicks of a slide 1, 2, 3, ... without empty clicks in between (not on a slide whose script
        counts its own steps, data-steps); speaker-note lines keep pointing at the same moment. */
    closeClickGaps(scene) {
      if (ownStepsOf(scene) || Array.from(scene.querySelectorAll('.chart[data-reveal-series], .chart[data-story], .chart [data-note-step], .chart [data-focus-step]')).some(node => node.closest('.chart'))) return false;   // (a chart's series and callouts take clicks too)
      const items = Array.from(scene.querySelectorAll('[data-reveal-step], [data-play-step]')).filter(node => !node.closest('.speaker-notes'));
      // a video or sound can have both: the click it appears on and the click it plays on
      const marks = items.flatMap(node => ['data-reveal-step', 'data-play-step'].map(attribute => ({ node, attribute, step: parseInt(node.getAttribute(attribute), 10) || 0 }))).filter(mark => mark.step > 0);
      const used = Array.from(new Set(marks.map(mark => mark.step))).sort((a, b) => a - b);
      const rank = step => used.filter(value => value <= step).length;   // 1, 2, 3, ... for the clicks in use
      if (used.every((step, index) => step === index + 1)) return false;
      marks.forEach(mark => mark.node.setAttribute(mark.attribute, rank(mark.step)));
      scene.querySelectorAll('.speaker-notes [data-note-step]').forEach(line => { const step = parseInt(line.getAttribute('data-note-step'), 10) || 0; if (step > 0) line.setAttribute('data-note-step', Math.max(1, rank(step))); });
      // only the clicks still in use keep their narration time; a cue of a click that is gone goes to the one before
      this.followClicks(scene, step => (used.includes(step) ? rank(step) : 0), step => Math.max(1, rank(step)));
      return true;
    },
    /** The narration times (every language) and the production cues "at click N" of a slide follow their click: moved(old)
        is the new number of click `old` (0: its time goes), cueMoved the same for a cue. A new click between marked ones gets a time between them. */
    followClicks(scene, moved, cueMoved = moved) {
      Array.from(scene.attributes, attribute => attribute.name).filter(name => /^data-narration-steps(-|$)/.test(name)).forEach(name => {
        const slots = [];
        scene.getAttribute(name).split(',').map(text => text.trim()).filter(text => parseFloat(text) >= 0).forEach((time, index) => { const to = moved(index + 1); if (to && slots[to - 1] === undefined) slots[to - 1] = time; });
        const times = slots.filter(time => time !== undefined).sort((a, b) => parseFloat(a) - parseFloat(b));   // (the moments stay in the order of the sound)
        slots.forEach((time, index) => { slots[index] = times.shift(); });
        for (let index = 0; index < slots.length; index++) {
          if (slots[index] !== undefined) continue;
          let next = index;
          while (slots[next] === undefined) next++;
          const from = index ? parseFloat(slots[index - 1]) : 0, to = parseFloat(slots[next]);
          for (let gap = index; gap < next; gap++) slots[gap] = String(Math.round((from + (to - from) * (gap - index + 1) / (next - index + 1)) * 10) / 10);
        }
        if (slots.length) scene.setAttribute(name, slots.join(',')); else scene.removeAttribute(name);
      });
      const notes = scene.querySelectorAll('aside.speaker-notes');   // (the notes' translations keep their clicks too)
      notes.forEach(aside => Array.from(aside.attributes || []).filter(attribute => /^data-tr-(?!orig$)/.test(attribute.name)).forEach(attribute => aside.setAttribute(attribute.name, attribute.value.replace(/(data-note-step=")(\d{1,3})/g, (all, head, step) => head + cueMoved(Number(step))))));
      if (scene.hasAttribute('data-cues')) scene.setAttribute('data-cues', scene.getAttribute('data-cues').replace(/(\|\s*at\s+click\s+)(\d{1,3})/gi, (all, head, step) => head + cueMoved(Number(step))));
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
    /** Zooms the canvas to `zoom`, keeping `point` (or the middle) where it was. */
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
        { top (the line's offsetTop in the row's offsetParent), depth, apply } or null where it cannot land.
        `rows` is the list of sibling rows (this one included) and `reorder(from, to)` reorders them; or `rows` is the function `where` itself. */
    dragRow(event, row, rows, reorder) {
      const where = typeof rows === 'function' ? rows : y => {
        const others = rows.filter(item => item !== row), at = others.findIndex(item => { const box = item.getBoundingClientRect(); return y < box.top + box.height / 2; });
        const from = rows.indexOf(row), to = at < 0 ? others.length : at, last = others[others.length - 1];
        return to === from ? null : { top: to < others.length ? others[to].offsetTop : last.offsetTop + last.offsetHeight, apply: () => reorder(from, to) };
      };
      const box = row.offsetParent;
      if (!box) return;
      const rect = row.getBoundingClientRect(), startY = event.clientY;
      let ghost = null, line = null, spot = null;
      const move = e => {
        if (e.pointerType === 'mouse' && !(e.buttons & 1)) { end(e); return; }   // its release was lost (outside the window): nothing moves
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
      const row = grip.closest('.anim-row'), canvas = editorCanvas.scene;   // (the slide as drawn: words typed just before give editor.selected a new node)
      const rows = Array.from(row.closest('.anim-card').querySelectorAll('.anim-row')).filter(item => item.querySelector(':scope > .anim-grip'));   // (the ones whose order can change, as shown)
      this.dragRow(event, row, rows, (from, to) => {
        if (editorCanvas.scene !== canvas) return;   // (Undo, or another slide opened while the row settled)
        const paths = rows.map(item => item.dataset.path);
        paths.splice(to, 0, paths.splice(from, 1)[0]);
        if (this.playStep >= 0) this.stopPlaying();   // a new still canvas: find the elements in it
        const list = paths.map(path => editorCanvas.elementAtPath(path.split('/').filter(Boolean).map(Number)));
        if (list.every(Boolean)) this.writeOrder(list); else editor.renderPanel();
      });
    },
    /** A press in the timeline: drags a row by its grip, or a bar earlier or later. */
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
      const marks = this.timelineMarks(row);
      const reach = Math.min(CONFIG.editor.barPullPx / width * total, CONFIG.editor.barPullMs);   // a few px on the track, never far in time (a narrow track)
      let snappedTo = '';
      row.classList.add('is-dragging');
      try { bar.setPointerCapture(event.pointerId); } catch (e) { /* the pointer is gone */ }
      const onMove = moveEvent => {
        const ms = (moveEvent.clientX - x) / width * total;
        const near = kind === 'delay' && !moveEvent.altKey ? this.nearestMark(marks, start + ms, reach) : null;   // Alt: no pull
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
        this.writeBarDrag(track, kind, value);
      };
      bar.addEventListener('pointermove', onMove);
      bar.addEventListener('pointerup', onUp);
      bar.addEventListener('pointercancel', onUp);
    },
    /** The other bars on the same timeline (between the same headings) as `row`: their starts and ends, which pull a dragged start ([{ at, text }]). */
    timelineMarks(row) {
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
      return marks;
    },
    /** The mark nearest to `at` (ms) within `reach`, or undefined. */
    nearestMark(marks, at, reach) {
      return marks.filter(mark => Math.abs(mark.at - at) < reach).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0];
    },
    /** A bar dragged in the timeline: its new click order (--order) or delay (the animation's definition) is written, one undo step. */
    writeBarDrag(track, kind, value) {
      if (this.playStep >= 0) this.stopPlaying();   // a new still canvas: find the element in it
      const element = editorCanvas.elementAtPath(track.dataset.path.split('/').filter(Boolean).map(Number));
      if (!element) { editor.renderPanel(); return; }
      if (kind === 'order') { editorCanvas.change(() => element.style.setProperty('--order', value), { rerender: true }); return; }   // (the reading order: a locked one takes part)
      if (editorLayers.refuses([element]) || !editor.animations()[element.getAttribute('data-animation')]) { editor.renderPanel(); return; }
      editorMotion.changeOwn(null, [{ element, edit: definition => { definition.delay = value; } }]);
      editor.renderPanel();
    },

