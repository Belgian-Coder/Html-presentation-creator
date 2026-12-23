//@ Section 17: editorOutline continued: writing the rows back into the slides (commit, titles, points, lists, order) and the keys, paste, grips and chips of the Outline view.
//@ inside: const editorOutline = { ... } (from 17-editor-outline-view; the object ends here)
//@ uses: editor, editorCanvas, editorLanguages, editorTools, outlineSlides, placeSlide, slideBannerOf, CONFIG, deck, showToast, revealStepOf, outlinePlan, outlineNewStep, outlinePasteLines (from 17-editor-core-editor, 18-editor-canvas, 17-editor-languages, 19-tools-animations-2, 17-editor-outline-pictures, 13-copy-policy, 01-config, 02-state, 03-helpers, 17-editor-outline-view, 03c-interface)
//@ where: editor-only
    /* ---- Writing back ---- */
    /** A change in the rows: written into the slides after a short pause (the edits of one burst are one undo step). */
    later() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.commit(), CONFIG.editor.outlinePauseMs);
    },
    /** Words typed and still waiting for their pause go in now (before anything else changes, saves or exports the slides). */
    flush() { if (this.timer) this.commit(); },
    /** The rows into the slides now, as ONE undo step (nothing changed: no step). */
    commit() {
      clearTimeout(this.timer);
      this.timer = 0;
      if (!this.on || !this.doc || editor.model !== this.model) return;
      const rows = this.readRows(), plan = outlinePlan(this.before, rows);
      if (!plan.changed) return;
      const { nextLabel, nextWhere, nextThemeChange, oneStep } = editor;   // (this step may come just before another one that is being made: its name stays its own)
      Object.assign(editor, { nextLabel: ui('editor.historyOutlineView'), nextWhere: undefined, nextThemeChange: false, oneStep: null });
      try {
        editor.edit(() => this.apply(plan, rows), { render: false });
      } finally { Object.assign(editor, { nextLabel, nextWhere, nextThemeChange, oneStep }); }
      this.revision = editor.revision;   // (the rows are the slides now: the redraw below leaves them)
      this.renumber();
      editor.renderAll();
    },
    /** Carries out a plan: new slides, titles, points (moved, new, changed, gone), the slide order. */
    apply(plan, rows) {
      const touched = new Set(), lists = new Set(), nested = new Set();   // (nested: the lists that hold sub-lists, before anything moves)
      plan.slides.forEach(slide => { if (slide.ref) slide.ref.querySelectorAll('li').forEach(item => { if (this.nestedOf(item)) nested.add(item.parentElement); }); });
      const made = [];
      plan.slides.forEach(slide => {
        if (slide.ref) { if (slide.titleChanged) { this.writeTitle(slide.ref, slide.title); touched.add(slide.ref); } return; }
        slide.ref = editor.insertSlide(outlineSlides.build({ kind: 'points', title: this.plain(slide.title), chapter: '', points: [], numbers: [], notes: [] }), null);
        made.push(slide.ref);
        if (slide.at >= 0) this.refs.set(rows[slide.at].row, slide.ref);
      });
      plan.slides.forEach(slide => { if (slide.pointsChanged) { this.writePoints(slide.ref, slide.points, rows, touched, lists, nested); touched.add(slide.ref); } });
      plan.removed.forEach(point => {
        lists.add(point.item.parentElement);
        const scene = point.item.closest('section.scene');
        if (scene) touched.add(scene);
        this.removeNode(point.item);
      });
      lists.forEach(list => { if (list.isConnected && !list.querySelector(':scope > li')) this.removeNode(list); });   // (a list left empty goes)
      if (plan.moved) this.reorder(plan.slides.map(slide => slide.ref));
      editorTalkView.joinActive(made);
      touched.forEach(scene => editor.changedNodes.add(scene));
      const keptBefore = new Map(this.before.map(slide => [slide.ref, slide]));
      this.before = plan.slides.map(slide => (slide.kept ? keptBefore.get(slide.ref) : { ref: slide.ref, title: slide.title, points: slide.points.map(point => ({ ref: point.ref, text: point.text, level: point.level })) }));
      plan.slides.forEach(slide => slide.points.forEach(point => { rows[point.at].row.dataset.level = String(point.level); }));
      rows.forEach(({ row }) => { if (row.dataset) delete row.dataset.moved; });
    },
    /** HTML typed in a row, ready for the slide: safe, inline only, no closing line break. */
    cleanHtml(html) { return editorLanguages.cleanHtml(html).replace(/&nbsp;/g, ' ').replace(/(<br\s*\/?>\s*)+$/i, '').trim(); },
    /** The words of some HTML. */
    plain(html) { const box = document.createElement('template'); box.innerHTML = String(html).replace(/<br\s*\/?>/gi, ' '); return box.content.textContent.replace(/\s+/g, ' ').trim(); },
    /** A slide's new title: into its heading (its name in the list follows when it was the heading's words), or into its name when it has no heading. */
    writeTitle(scene, html) {
      const heading = this.headingOf(scene);
      if (!heading) { scene.setAttribute('data-title', this.plain(html)); return; }
      const old = this.plain(heading.innerHTML), name = (scene.getAttribute('data-title') || '').trim();
      heading.innerHTML = this.cleanHtml(html);
      [heading, ...heading.querySelectorAll('[data-sample]')].forEach(element => element.removeAttribute('data-sample'));   // (typed over: no example any more)
      const words = this.plain(heading.innerHTML).slice(0, 80);
      if (words && (!name || name === old || editor.isStarterTitle(name))) scene.setAttribute('data-title', words);   // (a starter's chapter name is an example too)
    },
    /** The words of a point (its sub-points stay). */
    writePoint(point, html) {
      const clean = this.cleanHtml(html), nested = this.nestedOf(point.item);
      if (point.unit !== point.item) point.unit.innerHTML = clean;
      else if (nested) { Array.from(point.item.childNodes).forEach(node => { if (node !== nested) node.remove(); }); nested.insertAdjacentHTML('beforebegin', clean); }
      else point.item.innerHTML = clean;
      [point.unit, ...point.unit.querySelectorAll('[data-sample]')].forEach(element => element.removeAttribute('data-sample'));
    },
    /** The points of one slide in their order: each item is put in its place (a moved one comes from where it was), new ones are made like the item before them. */
    writePoints(scene, points, rows, touched, lists, nested) {
      const lastIn = new Map();
      let main = Array.from(scene.querySelectorAll('ul, ol')).find(list => this.lists.has(list) && !list.parentElement.closest('li')) || null;
      let top = null, flatUnder = false;   // (flatUnder: a sub-point beside `top` was placed, so the next ones go there too: the order stays)
      points.forEach(point => {
        let ref = point.ref;
        const from = ref && ref.item.closest('section.scene');
        if (from && from !== scene) touched.add(from);
        if (ref) lists.add(ref.item.parentElement);
        const own = ref && ref.item.parentElement;
        let list, flat = false;
        if (point.level === 1 || !top) {
          flatUnder = false;
          const stays = !(rows[point.at].row.dataset || {}).moved && own && this.lists.has(own) && own.closest('section.scene') === scene && !own.parentElement.closest('li');   // (a row moved by hand joins the list of the point before it)
          list = stays ? own : top ? top.item.parentElement : (main || (main = this.newList(scene)));
        } else {
          const under = top.item.parentElement;   // (a sub-point is written as its list already does: a sub-list, or data-level="2" beside its point)
          flat = flatUnder || (own === under && ref.item.getAttribute('data-level') === '2') ||
            (!(own && own.parentElement === top.item) && !nested.has(under) && (under.matches('.big-list') || !under.getAttribute('class')));
          list = flat ? under : own && own.parentElement === top.item ? own : (this.nestedOf(top.item) || this.newList(top.item, true));
          flatUnder = flat;
        }
        const after = lastIn.has(list) ? lastIn.get(list) : null;
        if (!ref) ref = point.ref = this.newPoint(list, after || (list === (top && top.item.parentElement) ? top.item : null), after);
        this.place(list, ref.item, after);
        if (flat) ref.item.setAttribute('data-level', '2'); else ref.item.removeAttribute('data-level');
        lastIn.set(list, ref.item);
        if (point.level === 1 || !top) top = ref;
        if (point.changed) this.writePoint(ref, point.text);
        this.refs.set(rows[point.at].row, ref);
      });
    },
    /** A new list: the slide's points list after its heading, or a sub-list at the end of an item. */
    newList(host, nested) {
      const doc = host.ownerDocument, list = doc.createElement('ul');
      if (nested) host.appendChild(list);
      else {
        list.className = 'big-list reveal';
        list.setAttribute('style', '--order:1');
        const heading = this.headingOf(host);
        if (heading) heading.after(doc.createTextNode('\n        '), list);
        else host.insertBefore(list, host.querySelector(':scope > .speaker-notes'));
      }
      this.lists.add(list);
      return list;
    },
    /** A new empty point for `list`, made like `like` (an item: its classes and style, not its words, translations or comments); after `previous` (an item) it comes one click later. */
    newPoint(list, like, previous) {
      const doc = list.ownerDocument, model = like || list.querySelector(':scope > li');
      const bare = element => {
        Array.from(element.attributes).forEach(attribute => { if (/^(id|data-tr-.*|data-sample|data-rid|data-level|data-editor-note.*|data-review-ids|data-morph|data-trans-state)$/.test(attribute.name)) element.removeAttribute(attribute.name); });
        return element;
      };
      const item = model ? bare(model.cloneNode(false)) : doc.createElement('li');
      const modelPoint = model && this.pointOf(model);
      let unit = item;
      if (!modelPoint || modelPoint.unit !== model) { unit = modelPoint ? bare(modelPoint.unit.cloneNode(false)) : doc.createElement('span'); item.appendChild(unit); }
      [item, unit].forEach(node => node.removeAttribute('data-reveal-step'));
      const step = outlineNewStep(model ? revealStepOf(model) : 0, previous ? revealStepOf(previous) : 0), scene = list.closest('section.scene');
      if (step && previous && revealStepOf(previous) && scene) editorCanvas.makeRoomForClick(step, scene);   // (the later clicks move one on: the order stays)
      if (step) item.setAttribute('data-reveal-step', String(step));
      return { item, unit };
    },
    /** Puts `item` in `list` right after `after` (null: first), on a line of its own; an item already there stays. */
    place(list, item, after) {
      if (item.parentElement === list && (after ? after.nextElementSibling === item : list.firstElementChild === item)) return;
      const first = list.querySelector(':scope > li');
      const space = list.ownerDocument.createTextNode(first && first.previousSibling && first.previousSibling.nodeType === Node.TEXT_NODE && !first.previousSibling.nodeValue.trim() ? first.previousSibling.nodeValue : '\n          ');
      if (item.parentNode) this.removeNode(item);
      if (after) after.after(space, item);
      else if (first) { const anchor = first.previousSibling && first.previousSibling.nodeType === Node.TEXT_NODE ? first.previousSibling : first; list.insertBefore(space, anchor); list.insertBefore(item, anchor); }
      else list.append(space, item);
    },
    /** Takes a node out with the blank line before it. */
    removeNode(node) {
      const space = node.previousSibling;
      if (space && space.nodeType === Node.TEXT_NODE && !space.nodeValue.trim()) space.remove();
      node.remove();
    },
    /** The slides in this order (only those out of place move, with their banners). */
    reorder(scenes) {
      const nextOf = scene => { let next = scene.nextElementSibling; while (next && !next.matches('section.scene')) next = next.nextElementSibling; return next; };
      for (let at = scenes.length - 1; at >= 0; at--) {
        const scene = scenes[at], want = scenes[at + 1] || null;
        if (nextOf(scene) === want) continue;
        const banner = editor.detachSlide(scene);
        let anchor = want ? (slideBannerOf(want) || want) : editor.endOfSlidesMarker();
        while (anchor && anchor.previousSibling && anchor.previousSibling.nodeType === Node.TEXT_NODE && !anchor.previousSibling.textContent.trim()) anchor = anchor.previousSibling;
        placeSlide(editor.modelStage(), scene, anchor, banner);
      }
    },

    /* ---- Keys ---- */
    /** A key while the Outline view is on (editor.onKeyDown asks first): Esc, undo, and the outline's own keys in a row. True when it took the key. */
    onKey(event) {
      const ctrl = event.ctrlKey || event.metaKey, key = event.key, active = document.activeElement;
      const here = this.element.contains(active) || active === document.body || active === editor.element;
      if (key === 'Escape' && here && editor.element.querySelector('.editor-dialog').hidden && !deck.classList.contains('has-menu')) { event.preventDefault(); this.setView(false); return true; }
      const text = active && active.closest && active.closest('.oview-text');
      if (!text || !this.doc.contains(text) || event.isComposing || event.keyCode === 229) return false;   // (typing with an input method: left alone)
      const lower = key.toLowerCase();
      if (ctrl && !event.altKey && (lower === 'z' || lower === 'y')) {
        event.preventDefault();
        this.commit();
        if (lower === 'y' || event.shiftKey) editor.redo(); else editor.undo();
        return true;
      }
      if (ctrl && lower === 's') { this.commit(); return false; }
      if (ctrl && ['b', 'i', 'u'].includes(lower)) { event.preventDefault(); return true; }   // (bold and the like: Slide view)
      const row = text.parentElement;
      if (key === 'Enter' && !ctrl && !event.altKey) { event.preventDefault(); if (!event.shiftKey) this.enter(row, text); return true; }
      if (key === 'Tab' && !ctrl && !event.altKey) { event.preventDefault(); this.indent(row, event.shiftKey ? -1 : 1); return true; }
      if (event.altKey && !ctrl && (key === 'ArrowUp' || key === 'ArrowDown')) { event.preventDefault(); this.move(row, key === 'ArrowUp' ? -1 : 1); return true; }
      if (!ctrl && !event.altKey && !event.shiftKey && (key === 'ArrowUp' || key === 'ArrowDown') && this.atEdge(text, key === 'ArrowUp')) {
        const next = key === 'ArrowUp' ? this.neighbour(row, -1) : this.neighbour(row, 1);
        if (next) { event.preventDefault(); this.setCaret(next.lastElementChild, key === 'ArrowUp' ? next.lastElementChild.textContent.length : 0); }
        return true;
      }
      const selection = window.getSelection(), collapsed = selection.rangeCount && selection.isCollapsed;
      if (key === 'Backspace' && !ctrl && !event.altKey && collapsed && this.caretOffset(text) === 0) { event.preventDefault(); this.joinUp(row); return true; }
      if (key === 'Delete' && !ctrl && !event.altKey && collapsed && this.caretOffset(text) === text.textContent.length) { event.preventDefault(); this.joinDown(row); return true; }
      return false;   // (typing: the browser's own)
    },
    /** The title or point row before (-1) or after (1) `row`. */
    neighbour(row, step) {
      let next = step < 0 ? row.previousElementSibling : row.nextElementSibling;
      while (next && next.dataset.level === 'chips') next = step < 0 ? next.previousElementSibling : next.nextElementSibling;
      return next;
    },
    /** True when the caret is on the first (up) or last line of a text, where ↑ ↓ go on to the next row. */
    atEdge(text, up) {
      const selection = window.getSelection();
      if (!selection.rangeCount || !selection.isCollapsed) return false;
      const rect = selection.getRangeAt(0).getClientRects()[0], box = text.getBoundingClientRect();
      if (!rect) return up ? this.caretOffset(text) === 0 : this.caretOffset(text) === text.textContent.length;
      return up ? rect.top - box.top < rect.height * 0.8 : box.bottom - rect.bottom < rect.height * 0.8;
    },
    /** How many letters come before the caret in a text. */
    caretOffset(text) { return textCaretOffset(text); },
    /** The keyboard into a text with the caret after `offset` letters. */
    setCaret(text, offset) {
      placeTextCaret(text, offset);
      text.closest('.oview-row').scrollIntoView({ block: 'nearest' });
    },
    /** Where the caret is, to find it again after the rows are drawn anew: { index, offset }. */
    caretPlace() {
      const text = document.activeElement && document.activeElement.closest && document.activeElement.closest('.oview-text');
      if (!text || !this.doc.contains(text)) return null;
      return { index: this.rows().indexOf(text.parentElement), offset: this.caretOffset(text) };
    },
    /** The caret back at its place (the same row number, or the last row). */
    restoreCaret(place) {
      const rows = this.rows(), row = rows[Math.min(place.index, rows.length - 1)];
      if (row) this.setCaret(row.lastElementChild, place.offset);
    },
    /** A new row (no slide or point yet) at `level`, holding `content`. */
    newRow(level, content) {
      const box = document.createElement('div');
      box.innerHTML = this.rowHtml(level, '');
      const row = box.firstElementChild;
      if (content) row.lastElementChild.append(content);
      return row;
    },
    /** The rows that go with `row`: a title its chips and points, a point its sub-points. */
    blockOf(row) {
      const level = Number(row.dataset.level), block = [row];
      for (let next = row.nextElementSibling; next; next = next.nextElementSibling) {
        if (next.dataset.level === 'chips') { if (level === 0) { block.push(next); continue; } break; }
        if (level === 0 ? next.dataset.level === '0' : Number(next.dataset.level) <= level) break;
        block.push(next);
      }
      return block;
    },
    /** The last row of a slide's title and chips (a new first point goes after it). */
    titleEnd(row) { return row.nextElementSibling && row.nextElementSibling.dataset.level === 'chips' ? row.nextElementSibling : row; },
    /** After rows changed: levels made right, numbers again, written back after the pause. */
    changedRows() { this.normalize(); this.renumber(); this.later(); },
    /** Enter: a new point (a title's first point; a point with sub-points: its first sub-point), the words after the caret go with it; an empty point goes up a level. */
    enter(row, text) {
      const level = Number(row.dataset.level), selection = window.getSelection();
      if (!text.textContent.trim() && level > 0) { this.indent(row, -1); return; }   // (an empty point becomes a point a level up; an empty point at the top: a new slide)
      if (selection.rangeCount && !selection.isCollapsed) selection.getRangeAt(0).deleteContents();
      if (this.caretOffset(text) === 0 && text.textContent.length) {   // at the start: a new row before this one, the caret stays
        row.before(this.newRow(level));
        this.changedRows();
        return;
      }
      const range = document.createRange();
      range.selectNodeContents(text);
      if (selection.rangeCount) range.setStart(selection.getRangeAt(0).startContainer, selection.getRangeAt(0).startOffset);
      const tail = range.extractContents();
      const children = level > 0 && this.blockOf(row).length > 1;
      const fresh = this.newRow(level === 0 ? 1 : children ? Math.min(2, level + 1) : level, tail.textContent ? tail : null);
      (level === 0 ? this.titleEnd(row) : row).after(fresh);
      this.changedRows();
      this.setCaret(fresh.lastElementChild, 0);
    },
    /** Tab (+1) a level deeper, Shift+Tab (-1) up: a point becomes a sub-point, a point a new slide's title (the points under it go with it). A slide's own title stays a title. */
    indent(row, step) {
      const level = Number(row.dataset.level), previous = this.neighbour(row, -1);
      let next = level;
      if (step > 0) {
        if (level === 0 && this.refs.has(row)) { showToast(ui('editor.outlineViewKeepSlide')); return; }
        if (level === 0 && previous) next = 1;
        else if (level === 1 && previous && previous.dataset.level !== '0' && this.blockOf(row).length === 1) next = 2;
      } else if (level > 0) next = level - 1;
      if (next === level) return;
      if (next === 0) this.refs.delete(row);   // (a point that becomes a title: a new slide)
      row.dataset.level = String(next);
      const offset = this.caretOffset(row.lastElementChild);
      this.changedRows();
      this.setCaret(row.lastElementChild, offset);
    },
    /** Alt+↑ ↓: a slide past the slide before or after it; a point (with its sub-points) one line up or down, into the slide next to it at the edge. */
    move(row, step) {
      const block = this.blockOf(row), level = Number(row.dataset.level), offset = this.caretOffset(row.lastElementChild);
      if (level === 0) {
        if (step < 0) { let title = row.previousElementSibling; while (title && title.dataset.level !== '0') title = title.previousElementSibling; if (!title) return; title.before(...block); }
        else { const title = block[block.length - 1].nextElementSibling; if (!title) return; const next = this.blockOf(title); next[next.length - 1].after(...block); }
      } else if (step < 0) {
        let target = this.neighbour(row, -1);
        if (!target || (target.dataset.level === '0' && !this.neighbour(target, -1))) return;   // (the first slide's first point stays)
        while (target.dataset.level !== '0' && Number(target.dataset.level) > level) target = this.neighbour(target, -1);
        target.before(...block);   // (before a title: at the end of the slide before it)
      } else {
        const target = block[block.length - 1].nextElementSibling;
        if (!target) return;
        if (target.dataset.level === '0') this.titleEnd(target).after(...block);   // (the next slide's first point)
        else { const next = Number(target.dataset.level) <= level ? this.blockOf(target) : [target]; next[next.length - 1].after(...block); }
      }
      if (level) block.forEach(item => { item.dataset.moved = '1'; });
      this.changedRows();
      this.setCaret(row.lastElementChild, offset);
    },
    /** Backspace at the start: a sub-point goes up a level; a point or a new title joins the row before it (a slide's own title stays). */
    joinUp(row) {
      const level = Number(row.dataset.level), previous = this.neighbour(row, -1);
      if (level === 0 && this.refs.has(row)) { if (previous) showToast(ui('editor.outlineViewKeepSlide')); return; }
      if (level === 2) { this.indent(row, -1); return; }
      if (!previous) return;
      const target = previous.lastElementChild, at = target.textContent.length;
      target.append(...row.lastElementChild.childNodes);
      row.remove();
      this.changedRows();
      this.setCaret(target, at);
    },
    /** Delete at the end: the next row joins this one (a slide's own title stays). */
    joinDown(row) {
      const next = this.neighbour(row, 1);
      if (!next) return;
      if (next.dataset.level === '0' && this.refs.has(next)) { showToast(ui('editor.outlineViewKeepSlide')); return; }
      const text = row.lastElementChild, at = text.textContent.length;
      text.append(...next.lastElementChild.childNodes);
      next.remove();
      this.changedRows();
      this.setCaret(text, at);
    },
    /** Pasted text comes in plain; more lines make more rows ("# " or "## " a new slide, "- " a point; the first line goes on in this row unless the text starts with a line break). */
    onPaste(event) {
      const text = event.target.closest && event.target.closest('.oview-text');
      if (!text) return;
      event.preventDefault();
      const raw = (event.clipboardData || window.clipboardData).getData('text/plain'), { lines, fresh } = outlinePasteLines(raw);
      if (!lines.length) return;
      if (lines.length === 1 && !fresh) { document.execCommand('insertText', false, raw.replace(/\s+/g, ' ').trim()); return; }
      let row = text.parentElement;
      const level = Number(row.dataset.level);
      if (!fresh) document.execCommand('insertText', false, lines[0].text);
      lines.slice(fresh ? 0 : 1).forEach(line => {
        const base = Math.max(1, level === 0 ? 1 : level), next = line.title ? 0 : line.deeper ? Math.min(2, base + 1) : base;
        const fresh = this.newRow(next, document.createTextNode(line.text));
        (Number(row.dataset.level) === 0 && next > 0 ? this.titleEnd(row) : row).after(fresh);
        row = fresh;
      });
      this.changedRows();
      this.setCaret(row.lastElementChild, row.lastElementChild.textContent.length);
    },
    /** A press on a grip drags its slide (among the slides) or its point (among all points; the shared row drag shows where it lands). */
    onGrip(event) {
      const grip = event.target.closest('.oview-grip'), row = grip && grip.parentElement;
      if (!row || event.button !== 0) return;
      event.preventDefault();
      this.commit();
      const title = row.dataset.level === '0';
      const peers = Array.from(this.doc.children).filter(item => (title ? item.dataset.level === '0' : item.dataset.level === '1' || item.dataset.level === '2'));
      editorTools.dragRow(event, row, peers, (from, to) => {
        const block = this.blockOf(row), others = peers.filter(item => item !== row);
        const target = others[to];
        if (target && block.includes(target)) return;
        if (target) target.before(...block);
        else { const last = this.blockOf(others[others.length - 1]); last[last.length - 1].after(...block); }
        if (!title) block.forEach(item => { item.dataset.moved = '1'; });
        this.normalize();
        this.renumber();
        this.commit();
      });
    },
    /** A chip: the Slide view of its slide (the part is changed there). */
    onChip(event) {
      const chip = event.target.closest('.oview-chip');
      if (!chip) return;
      const scene = this.sceneOf(chip.parentElement.previousElementSibling);
      this.setView(false);
      if (scene) editor.select(scene);
    },
  };
