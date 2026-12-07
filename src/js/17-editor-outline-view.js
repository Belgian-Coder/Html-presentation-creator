//@ Section 17: editorOutline, the Outline view (every slide's title and points as one editable text that writes back into the slides) and outlinePlan (the outline's rows as slides, pure).
//@ uses: editor, editorCanvas, editorForm, editorLanguages, editorTools, outlineSlides, placeSlide, slideBannerOf, INLINE_TAGS, CONFIG, deck, escapeHtml, uiIcon, showToast, countText, playAgain, runSafely, revealStepOf (from 17-editor-core, 18-editor-canvas, 20g-editor-form, 17-editor-languages, 19-tools-animations-2, 17-editor-outline-pictures, 13-copy-policy, 01-config, 02-state, 03-helpers, 03b-icons)
//@ where: editor-only
  /* ---- View › Outline view ----
     The whole deck as one outline: per slide a title row and its points one level deeper (sub-points deeper still). Typing,
     Enter, Tab and Shift+Tab, Alt+↑ ↓ and the grips change the rows; after a short pause (CONFIG.editor.outlinePauseMs) the
     rows go back into the slides as ONE undo step (commit): outlinePlan compares them with the deck as it was read, and only
     what changed is written: a title into the slide's heading, a point into the list item it came from (a moved item keeps
     its translations, comments and click step). A new title row makes a new slide (title and points). What the outline cannot
     show (pictures, cards, charts, other texts, the notes) stays as it is and shows as a chip under the title. */
  const OUTLINE_SKIP = '.chart, table, nav, button, [data-block], [data-from-table], [data-no-edit], [data-edit-attr], [data-fx-runtime], [data-goto], .speaker-notes, .quiz-answers';

  /** The outline's rows ({ level: 0 title, 1 point, 2 sub-point; ref; text }) as slides, compared with `before` (the deck as read:
      [{ ref, title, points: [{ ref, text, level }] }]): { slides: [{ ref, at, title, titleChanged, points: [{ ref, at, text, level, changed }],
      pointsChanged, kept }], removed (the refs of points no row holds), moved (another slide order), changed }. `at` is the row's index.
      A ref that is unknown or used twice is new; a new slide or point with no words waits (left out); a slide no row names stays (kept) after the one it followed. */
  function outlinePlan(before, rows) {
    const slidesBefore = new Map(before.map(slide => [slide.ref, slide]));
    const pointsBefore = new Map();
    before.forEach(slide => slide.points.forEach(point => pointsBefore.set(point.ref, point)));
    const used = new Set(), slides = [];
    const empty = text => !/\S/.test(String(text).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' '));
    let open = null;
    rows.forEach((row, at) => {
      const ref = row.ref != null && !used.has(row.ref) ? row.ref : null;
      if (ref != null) used.add(ref);
      if (row.level === 0) {
        open = { ref: slidesBefore.has(ref) ? ref : null, at, title: row.text, points: [] };
        slides.push(open);
        return;
      }
      if (!open) { open = { ref: null, at: -1, title: '', points: [] }; slides.push(open); }
      const known = pointsBefore.has(ref);
      if (!known && empty(row.text)) return;   // (a new point with no words yet)
      open.points.push({ ref: known ? ref : null, at, text: row.text, level: row.level >= 2 && open.points.length ? 2 : 1 });
    });
    const made = slides.filter(slide => slide.ref != null || !empty(slide.title) || slide.points.length);   // (a new title with no words and no points yet)
    made.forEach(slide => {
      const old = slidesBefore.get(slide.ref);
      slide.titleChanged = !old || old.title !== slide.title;
      slide.points.forEach(point => { point.changed = point.ref == null || pointsBefore.get(point.ref).text !== point.text; });
      slide.pointsChanged = !old || old.points.length !== slide.points.length || slide.points.some((point, at) => point.changed || point.ref !== old.points[at].ref || point.level !== old.points[at].level);
      slide.kept = false;
    });
    const kept = new Set();
    before.forEach((slide, at) => {
      if (made.some(item => item.ref === slide.ref)) return;
      kept.add(slide.ref);
      const after = at ? made.findIndex(item => item.ref === before[at - 1].ref) : -1;
      made.splice(after + 1, 0, { ref: slide.ref, at: -1, title: slide.title, titleChanged: false, points: [], pointsChanged: false, kept: true });
    });
    const held = new Set();
    made.forEach(slide => slide.points.forEach(point => held.add(point.ref)));
    const removed = [];
    before.forEach(slide => { if (!kept.has(slide.ref)) slide.points.forEach(point => { if (!held.has(point.ref)) removed.push(point.ref); }); });
    const moved = made.length !== before.length || made.some((slide, at) => slide.ref !== before[at].ref);
    return { slides: made, removed, moved, changed: moved || removed.length > 0 || made.some(slide => slide.titleChanged || slide.pointsChanged) };
  }

  /** The click a new outline point comes on: one after the point before it (`previous`, its step), else the step of the item it is made like (`model`); 0: no click. */
  function outlineNewStep(model, previous) { return previous > 0 ? previous + 1 : Math.max(0, model || 0); }

  /** Pasted plain text as outline lines ({ text, title, point, deeper }; the "#", "-" or "1." mark taken off; `deeper`: a point indented more than the least indented point) and `fresh` (it starts with a line break). */
  function outlinePasteLines(raw) {
    const all = String(raw).split(/\r\n?|\n/).map(line => ({ indent: /^[ \t]*/.exec(line)[0].replace(/\t/g, '    ').length, text: line.replace(/\s+/g, ' ').trim() }));   // (the indent is measured before the line is trimmed)
    const fresh = !all.length || !all[0].text;
    const lines = all.filter(line => line.text).map(({ indent, text }) => {
      const title = /^#{1,6}\s+(.*)$/.exec(text), point = !title && /^(?:[-*+•]|\d+[.)])\s+(.*)$/.exec(text);
      return { indent, title: !!title, point: !!point, text: title ? title[1] : point ? point[1] : text };
    });
    const base = Math.min(...lines.filter(line => line.point).map(line => line.indent));
    return { fresh, lines: lines.map(({ indent, title, point, text }) => ({ text, title, point, deeper: point && indent > base })) };
  }

  const editorOutline = {
    on: false,
    element: null,
    doc: null,              // the rows: .oview-row (title or point) and .oview-chips
    refs: new WeakMap(),    // a row → what it came from: its slide (a title) or { item, unit } (a point); a new row has none
    lists: new WeakSet(),   // the lists of the slides whose items are points
    before: [],             // the deck as last read or written (outlinePlan's `before`)
    revision: -1,           // editor.revision when the rows and the slides were last the same
    model: null,
    timer: 0,
    followTimer: 0,
    shown: null,            // the slide whose title was last marked as the open one
    editable: 'true',

    /** Once, the first time it opens: the view's box (in the place of the slide) and what it listens to. */
    setUp() {
      const element = this.element = document.createElement('section');
      element.className = 'editor-oview';
      element.hidden = true;
      element.setAttribute('aria-label', ui('editor.outlineView'));
      element.innerHTML = '<header class="oview-head"><b class="oview-title"></b><span class="oview-count"></span><span class="oview-keys"></span>' +
        '<button type="button" class="oview-back"></button></header><p class="editor-note oview-lang" hidden></p><div class="oview-doc"></div>';
      element.querySelector('.oview-title').innerHTML = uiIcon('list') + '<span>' + escapeHtml(ui('editor.outlineView')) + '</span>';
      element.querySelector('.oview-keys').textContent = ui('editor.outlineViewKeys');
      const back = element.querySelector('.oview-back');
      back.innerHTML = uiIcon('square') + '<span>' + escapeHtml(ui('editor.formToSlide')) + '</span>';
      back.title = ui('editor.outlineViewBackTooltip');
      back.addEventListener('click', () => this.setView(false));
      const doc = this.doc = element.querySelector('.oview-doc');
      doc.addEventListener('input', () => this.later());
      doc.addEventListener('paste', event => this.onPaste(event));
      doc.addEventListener('drop', event => event.preventDefault());
      doc.addEventListener('pointerdown', event => this.onGrip(event));
      doc.addEventListener('click', event => this.onChip(event));
      doc.addEventListener('focusin', event => this.followCaret(event.target));
      element.addEventListener('focusout', () => setTimeout(() => { if (this.on && !element.contains(document.activeElement)) this.commit(); }, 0));   // (the words go in when the keyboard leaves the outline)
      editor.element.querySelector('.editor-canvas').after(element);
      try { const probe = document.createElement('div'); probe.contentEditable = 'plaintext-only'; if (probe.contentEditable === 'plaintext-only') this.editable = 'plaintext-only'; } catch (error) { this.editable = 'true'; }
    },
    /** Switches between the Outline view and the Slide view. */
    toggle() { this.setView(!this.on); },
    /** Outline view (true) or Slide view (false). */
    setView(on) {
      if (!editor.element || on === this.on) return;
      if (on) {
        if (!this.element) this.setUp();
        editorCanvas.finishTyping();
        if (editorForm.on) editorForm.setView(false);
        this.on = true;
        this.element.hidden = false;
        editor.element.classList.add('is-outline-view');
        this.render();
        playAgain(this.doc, 'is-entering');
        this.focusSlide(editor.selected);
      } else {
        this.commit();
        this.on = false;
        this.element.hidden = true;
        editor.element.classList.remove('is-outline-view');
        requestAnimationFrame(() => { if (editor.isOpen()) editorCanvas.fit(); });
        playAgain(editor.element.querySelector('.editor-canvas'), 'is-entering');
        editor.focusRegion(0, true);
      }
    },

    /* ---- Reading the slides ---- */
    /** True when `element` (or a parent of it inside the slide) is something the outline leaves alone. */
    skipped(element, scene) {
      for (let node = element; node && node !== scene; node = node.parentElement) if (node.matches(OUTLINE_SKIP) || Array.from(node.classList).some(name => name.startsWith('fx-'))) return true;
      return false;
    },
    /** The slide's title text: its first h1 or h2 you can type in, else null. */
    headingOf(scene) { return Array.from(scene.querySelectorAll('h1, h2')).find(heading => !this.skipped(heading, scene) && editorLanguages.isTextUnit(heading)) || null; },
    /** The list inside a list item (its sub-points), else null. */
    nestedOf(item) { const last = item.lastElementChild; return last && (last.tagName === 'UL' || last.tagName === 'OL') ? last : null; },
    /** A list item as a point { item, unit } (unit: the element that holds its words, the item or its one span), else null. */
    pointOf(item) {
      if (item.tagName !== 'LI' || item.matches(OUTLINE_SKIP)) return null;
      const nested = this.nestedOf(item), nodes = Array.from(item.childNodes).filter(node => node !== nested);
      const elements = nodes.filter(node => node.nodeType === Node.ELEMENT_NODE);
      const inline = element => INLINE_TAGS.has(element.tagName) && !element.matches('.count-up, [data-edit-attr], [data-no-edit]') && Array.from(element.querySelectorAll('*')).every(inner => INLINE_TAGS.has(inner.tagName));
      if (!elements.every(inline)) return null;
      const own = nodes.filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.nodeValue).join('');
      if (!/\S/.test(own) && elements.length === 1 && elements[0].tagName === 'SPAN') return { item, unit: elements[0] };
      return { item, unit: item };
    },
    /** True for a list whose items are all points (sub-points one level deep at most). */
    isPointList(list, scene) {
      if (this.skipped(list, scene) || !list.children.length) return false;
      return Array.from(list.children).every(item => {
        const nested = this.pointOf(item) && this.nestedOf(item);
        return this.pointOf(item) && (!nested || (nested.children.length > 0 && Array.from(nested.children).every(sub => this.pointOf(sub) && !this.nestedOf(sub))));
      });
    },
    /** The words of a point as HTML (an item's own words without its sub-points). */
    pointHtml(point) {
      if (point.unit !== point.item) return point.unit.innerHTML.trim();
      const box = point.item.ownerDocument.createElement('div'), nested = this.nestedOf(point.item);
      Array.from(point.item.childNodes).forEach(node => { if (node !== nested) box.appendChild(node.cloneNode(true)); });
      return box.innerHTML.trim();
    },
    /** What the outline shows of a slide: { heading, points: [{ item, unit, level }], chips: [{ kind, words }] }. */
    partsOf(scene) {
      const heading = this.headingOf(scene), points = [];
      const lists = Array.from(scene.querySelectorAll('ul, ol')).filter(list => !list.parentElement.closest('li') && this.isPointList(list, scene));
      lists.forEach(list => {
        this.lists.add(list);
        Array.from(list.children).forEach(item => {
          points.push(Object.assign(this.pointOf(item), { level: 1 }));
          const nested = this.nestedOf(item);
          if (nested) { this.lists.add(nested); Array.from(nested.children).forEach(sub => points.push(Object.assign(this.pointOf(sub), { level: 2 }))); }
        });
      });
      return { heading, points, chips: this.chipsOf(scene, heading ? [heading, ...lists] : lists) };
    },
    /** The parts of a slide the outline does not show, as chips (the speaker notes too). */
    chipsOf(scene, shown) {
      const chips = [];
      const visit = element => {
        if (shown.includes(element) || element.matches('style, script, template, [data-fx-runtime], .slide-footer')) return;
        if (element.matches('aside.speaker-notes')) { if (/\p{L}/u.test(element.textContent)) chips.push({ kind: 'notes', words: this.wordsOf(element) }); return; }
        if (shown.some(part => element.contains(part))) { Array.from(element.children).forEach(visit); return; }
        if (/[\p{L}\p{N}]/u.test(element.textContent) || element.matches('img, picture, video, audio, svg, canvas, iframe') || element.querySelector('img, video, audio, svg, canvas, iframe')) chips.push({ kind: this.kindOf(element), words: this.wordsOf(element) });
      };
      Array.from(scene.children).forEach(visit);
      return chips;
    },
    /** The words of a part, a space between its pieces ("01" and "First chapter" do not run together). */
    wordsOf(element) {
      const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT), words = [];
      while (walker.nextNode()) words.push(walker.currentNode.nodeValue);
      return words.join(' ');
    },
    /** The kind of a part the outline does not show (its chip's name). */
    kindOf(element) {
      const has = selector => element.matches(selector) || !!element.querySelector(selector);
      if (Array.from(element.classList).some(name => name.startsWith('fx-')) || element.querySelector('[class*="fx-"]')) return 'effect';
      const kinds = [['.chart', 'chart'], ['table', 'table'], ['blockquote', 'quote'], ['.stats, .stat, .count-up', 'numbers'], ['.cards, .card', 'cards'], ['video, audio', 'media'], ['img, picture', 'picture'], ['ul, ol', 'list'], ['svg, canvas', 'drawing']];
      const found = kinds.find(([selector]) => has(selector));
      return found ? found[1] : 'text';
    },

    /* ---- Drawing the rows ---- */
    /** One row's HTML: a title (level 0) or a point (1, 2); `name`: a slide with no heading (its name in the list is the title). */
    rowHtml(level, html, name) {
      return '<div class="oview-row" data-level="' + level + '"' + (name ? ' data-kind="name"' : '') + '><span class="oview-grip" aria-hidden="true"></span><span class="oview-mark" aria-hidden="true"></span>' +
        '<div class="oview-text" contenteditable="' + this.editable + '" role="textbox" spellcheck="true">' + html + '</div></div>';
    },
    /** The chips of a slide's other parts (at most six, then "+ n more"). */
    chipsHtml(chips) {
      if (!chips.length) return '';
      const short = words => { const text = words.replace(/\s+/g, ' ').trim(); return text.length > 34 ? text.slice(0, 34).replace(/\s+\S*$/, '') + '…' : text; };
      const tip = escapeHtml(ui('editor.outlineChipTooltip'));
      return '<div class="oview-chips" data-level="chips">' + chips.slice(0, 6).map(chip => {
        const words = ['text', 'quote', 'notes', 'list'].includes(chip.kind) ? short(chip.words) : '';
        return '<button type="button" class="oview-chip" data-kind="' + chip.kind + '" title="' + tip + '" tabindex="-1"><b>' + escapeHtml(ui('editor.outlineChip.' + chip.kind)) + '</b>' + (words ? ' ' + escapeHtml(words) : '') + '</button>';
      }).join('') + (chips.length > 6 ? '<span class="oview-chip is-more">' + escapeHtml(ui('editor.outlineChipMore', { count: chips.length - 6 })) + '</span>' : '') + '</div>';
    },
    /** Draws every row from the slides (keepCaret: the caret stays at its place, e.g. after Undo). */
    render(keepCaret) {
      const place = keepCaret ? this.caretPlace() : null;
      const clean = html => editorLanguages.cleanHtml(html);
      const html = [], refs = [], before = [];
      editor.modelScenes().forEach(scene => {
        const parts = this.partsOf(scene), slide = { ref: scene, points: [] };
        before.push(slide);
        html.push(parts.heading ? this.rowHtml(0, clean(parts.heading.innerHTML.trim())) : this.rowHtml(0, escapeHtml(scene.getAttribute('data-title') || ''), true));
        refs.push({ ref: scene, slide });
        html.push(this.chipsHtml(parts.chips));
        parts.points.forEach(point => {
          html.push(this.rowHtml(point.level, clean(this.pointHtml(point))));
          const ref = { item: point.item, unit: point.unit };
          refs.push({ ref, slide, point: { ref, level: point.level } });
        });
      });
      this.doc.innerHTML = html.join('');
      this.refs = new WeakMap();
      this.rows().forEach((row, at) => {   // what each row says now (as the browser wrote it): outlinePlan compares with this
        const entry = refs[at], text = row.lastElementChild.innerHTML;
        this.refs.set(row, entry.ref);
        if (entry.point) entry.slide.points.push(Object.assign(entry.point, { text })); else entry.slide.title = text;
      });
      this.before = before;
      this.revision = editor.revision;
      this.model = editor.model;
      this.renumber();
      const lang = this.element.querySelector('.oview-lang');
      lang.hidden = !editorLanguages.code();
      if (!lang.hidden) lang.textContent = ui('editor.outlineViewOriginal', { name: editorLanguages.originalName() });
      if (place) this.restoreCaret(place);
      this.markCurrent(true);
    },
    /** The title and point rows, in order. */
    rows() { return Array.from(this.doc.querySelectorAll(':scope > .oview-row')); },
    /** The rows as outlinePlan reads them. */
    readRows() { return this.rows().map(row => ({ level: Number(row.dataset.level), ref: this.refs.has(row) ? this.refs.get(row) : null, text: row.lastElementChild.innerHTML, row })); },
    /** Slide numbers, labels and the count in the head, after rows changed. */
    renumber() {
      let slides = 0, points = 0;
      this.rows().forEach(row => {
        const text = row.lastElementChild;
        if (row.dataset.level === '0') {
          slides++;
          row.querySelector('.oview-mark').textContent = String(slides);
          text.setAttribute('aria-label', ui('editor.outlineViewTitleLabel', { number: slides }));
          text.dataset.placeholder = ui('editor.outlineViewTitleHint');
        } else {
          points++;
          text.setAttribute('aria-label', ui(row.dataset.level === '2' ? 'editor.outlineViewSubLabel' : 'editor.outlineViewPointLabel'));
          text.dataset.placeholder = ui('editor.outlineViewPointHint');
        }
      });
      this.element.querySelector('.oview-count').textContent = countText(slides, 'editor.outlineViewCountOne', 'editor.outlineViewCount', { points });
    },
    /** A sub-point right under a title is a point (it has no point to hang from). */
    normalize() {
      let previous = null;
      Array.from(this.doc.children).forEach(row => {
        if (row.dataset.level === 'chips') return;
        if (row.dataset.level === '2' && (!previous || previous.dataset.level === '0')) row.dataset.level = '1';
        previous = row;
      });
    },
    /** The slide list, undo, Find…: the rows follow a change made elsewhere; the current slide's title is marked. */
    follow() {
      if (!this.on || !this.doc) return;
      if (editor.revision !== this.revision || editor.model !== this.model) { clearTimeout(this.timer); this.timer = 0; this.render(true); return; }
      this.markCurrent();
    },
    /** The title row of the open slide is marked (and scrolled to when another slide was chosen elsewhere). */
    markCurrent(scroll) {
      const row = this.rows().find(item => this.refs.get(item) === editor.selected);
      this.doc.querySelectorAll('.oview-row.is-current').forEach(item => { if (item !== row) item.classList.remove('is-current'); });
      if (!row) return;
      row.classList.add('is-current');
      if ((scroll || this.shown !== editor.selected) && !this.element.contains(document.activeElement)) row.scrollIntoView({ block: 'nearest' });
      this.shown = editor.selected;
    },
    /** The keyboard goes to the title of `scene`. */
    focusSlide(scene) {
      const row = this.rows().find(item => this.refs.get(item) === scene) || this.rows()[0];
      if (!row) return;
      row.scrollIntoView({ block: 'center' });
      this.setCaret(row.lastElementChild, row.lastElementChild.textContent.length);
    },
    /** The caret moved to another slide's rows: that slide becomes the open one (a moment later, so arrows stay quick). */
    followCaret(target) {
      const row = target.closest && target.closest('.oview-row');
      if (!row) return;
      clearTimeout(this.followTimer);
      this.followTimer = setTimeout(() => {
        const scene = this.sceneOf(row);
        if (scene && scene !== editor.selected && scene.isConnected) { this.shown = scene; editor.select(scene); }
      }, 150);
    },
    /** The slide a row belongs to (its title row's slide; a new slide not made yet: none). */
    sceneOf(row) {
      let title = row;
      while (title && title.dataset.level !== '0') title = title.previousElementSibling;
      const ref = title && this.refs.get(title);
      return ref && ref.nodeType === Node.ELEMENT_NODE ? ref : null;
    },

    /* ---- Writing back ---- */
    /** A change in the rows: written into the slides after a short pause (the edits of one burst are one undo step). */
    later() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.commit(), CONFIG.editor.outlinePauseMs);
    },
    /** The rows into the slides now, as ONE undo step (nothing changed: no step). */
    commit() {
      clearTimeout(this.timer);
      this.timer = 0;
      if (!this.on || !this.doc || editor.model !== this.model) return;
      const rows = this.readRows(), plan = outlinePlan(this.before, rows);
      if (!plan.changed) return;
      editor.nextLabel = ui('editor.historyOutlineView');
      try {
        editor.edit(() => this.apply(plan, rows), { render: false });
      } finally { editor.nextLabel = null; }
      this.revision = editor.revision;   // (the rows are the slides now: the redraw below leaves them)
      this.renumber();
      editor.renderAll();
    },
    /** Carries out a plan: new slides, titles, points (moved, new, changed, gone), the slide order. */
    apply(plan, rows) {
      const touched = new Set(), lists = new Set();
      plan.slides.forEach(slide => {
        if (slide.ref) { if (slide.titleChanged) { this.writeTitle(slide.ref, slide.title); touched.add(slide.ref); } return; }
        slide.ref = editor.insertSlide(outlineSlides.build({ kind: 'points', title: this.plain(slide.title), chapter: '', points: [], numbers: [], notes: [] }), null);
        if (slide.at >= 0) this.refs.set(rows[slide.at].row, slide.ref);
      });
      plan.slides.forEach(slide => { if (slide.pointsChanged) { this.writePoints(slide.ref, slide.points, rows, touched, lists); touched.add(slide.ref); } });
      plan.removed.forEach(point => {
        lists.add(point.item.parentElement);
        const scene = point.item.closest('section.scene');
        if (scene) touched.add(scene);
        this.removeNode(point.item);
      });
      lists.forEach(list => { if (list.isConnected && !list.querySelector(':scope > li')) this.removeNode(list); });   // (a list left empty goes)
      if (plan.moved) this.reorder(plan.slides.map(slide => slide.ref));
      touched.forEach(scene => editor.changedNodes.add(scene));
      const keptBefore = new Map(this.before.map(slide => [slide.ref, slide]));
      this.before = plan.slides.map(slide => (slide.kept ? keptBefore.get(slide.ref) : { ref: slide.ref, title: slide.title, points: slide.points.map(point => ({ ref: point.ref, text: point.text, level: point.level })) }));
      plan.slides.forEach(slide => slide.points.forEach(point => { rows[point.at].row.dataset.level = String(point.level); }));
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
    writePoints(scene, points, rows, touched, lists) {
      const lastIn = new Map();
      let main = Array.from(scene.querySelectorAll('ul, ol')).find(list => this.lists.has(list) && !list.parentElement.closest('li')) || null;
      let top = null;
      points.forEach(point => {
        let ref = point.ref;
        const from = ref && ref.item.closest('section.scene');
        if (from && from !== scene) touched.add(from);
        if (ref) lists.add(ref.item.parentElement);
        let list;
        if (point.level === 1 || !top) {
          const own = ref && ref.item.parentElement;
          list = own && this.lists.has(own) && own.closest('section.scene') === scene && !own.parentElement.closest('li') ? own : top ? top.item.parentElement : (main || (main = this.newList(scene)));
        } else {
          const own = ref && ref.item.parentElement;
          list = own && own.parentElement === top.item ? own : (this.nestedOf(top.item) || this.newList(top.item, true));
        }
        const after = lastIn.has(list) ? lastIn.get(list) : null;
        if (!ref) ref = point.ref = this.newPoint(list, after || (list === (top && top.item.parentElement) ? top.item : null), after);
        this.place(list, ref.item, after);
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
        Array.from(element.attributes).forEach(attribute => { if (/^(id|data-tr-.*|data-sample|data-rid|data-editor-note.*|data-review-ids|data-morph)$/.test(attribute.name)) element.removeAttribute(attribute.name); });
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
    caretOffset(text) {
      const selection = window.getSelection();
      if (!selection.rangeCount || !text.contains(selection.anchorNode)) return 0;
      const range = document.createRange();
      range.selectNodeContents(text);
      range.setEnd(selection.getRangeAt(0).startContainer, selection.getRangeAt(0).startOffset);
      return range.toString().length;
    },
    /** The keyboard into a text with the caret after `offset` letters. */
    setCaret(text, offset) {
      text.focus({ preventScroll: true });
      const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT), range = document.createRange();
      let left = offset, node, placed = false;
      while ((node = walker.nextNode())) {
        if (left <= node.nodeValue.length) { range.setStart(node, left); placed = true; break; }
        left -= node.nodeValue.length;
      }
      if (!placed) { range.selectNodeContents(text); range.collapse(false); }
      range.collapse(true);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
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
