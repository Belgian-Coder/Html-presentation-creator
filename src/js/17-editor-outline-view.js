//@ Section 17: editorOutline, the Outline view (every slide's title and points as one editable text that writes back into the slides) and outlinePlan (the outline's rows as slides, pure).
//@ uses: editor, editorCanvas, editorForm, editorLanguages, editorTools, outlineSlides, placeSlide, slideBannerOf, INLINE_TAGS, CONFIG, deck, escapeHtml, uiIcon, showToast, countText, playAgain, runSafely, revealStepOf (from 17-editor-core-editor, 17-editor-core, 18-editor-canvas, 20g-editor-form, 17-editor-languages, 19-tools-animations-2, 17-editor-outline-pictures, 13-copy-policy, 01-config, 02-state, 03-helpers, 03b-icons, 03c-interface)
//@ where: editor-only
  /* ---- View › Outline view ----
     The whole deck as one outline: per slide a title row and its points one level deeper (sub-points deeper still). Typing,
     Enter, Tab and Shift+Tab, Alt+↑ ↓ and the grips change the rows; after a short pause (CONFIG.editor.outlinePauseMs) the
     rows go back into the slides as ONE undo step (commit): outlinePlan compares them with the deck as it was read, and only
     what changed is written: a title into the slide's heading, a point into the list item it came from (a moved item keeps
     its translations, comments and click step). A new title row makes a new slide (title and points). What the outline cannot
     show (pictures, cards, charts, other texts, the notes) stays as it is and shows as a chip under the title. */
  const OUTLINE_SKIP = '.chart, table, nav, button, [data-block], [data-from-table], [data-no-edit], [data-edit-attr], [data-fx-runtime], [data-goto], .speaker-notes, .quiz-answers, .process-steps';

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

  /** The contenteditable value for a plain-text field: 'plaintext-only' where the browser has it (Firefox before 136 does not: there 'true', and a paste is made plain). */
  function plainTextEditable() {
    try { const probe = document.createElement('div'); probe.contentEditable = 'plaintext-only'; return probe.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; } catch (error) { return 'true'; }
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
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && this.timer) { this.flush(); editor.flushDraft(); } });   // (hidden: the waiting words go into the draft at once)
      this.editable = plainTextEditable();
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
        clearTimeout(this.followTimer);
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
    /** The slide's title text: its first h1 or h2 you can type in (not one with a counted number, at any depth: typing here would make it plain words), else null. */
    headingOf(scene) { return Array.from(scene.querySelectorAll('h1, h2')).find(heading => !this.skipped(heading, scene) && (editorLanguages.isTextUnit(heading) || editorLanguages.inlineOnly(heading)) && !heading.querySelector('.count-up, [data-edit-attr], [data-no-edit]')) || null; },
    /** The list inside a list item (its sub-points), else null. */
    nestedOf(item) { const last = item.lastElementChild; return last && (last.tagName === 'UL' || last.tagName === 'OL') ? last : null; },
    /** A list item as a point { item, unit } (unit: the element that holds its words, the item or its one span), else null. */
    pointOf(item) {
      if (item.tagName !== 'LI' || item.matches(OUTLINE_SKIP)) return null;
      const nested = this.nestedOf(item), nodes = Array.from(item.childNodes).filter(node => node !== nested);
      const elements = nodes.filter(node => node.nodeType === Node.ELEMENT_NODE);
      const inline = element => INLINE_TAGS.has(element.tagName) && !element.matches('.count-up, [data-edit-attr], [data-no-edit]') && Array.from(element.querySelectorAll('*')).every(inner => INLINE_TAGS.has(inner.tagName) && !inner.matches('.count-up, [data-edit-attr], [data-no-edit]'));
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
        Array.from(list.children).forEach((item, index) => {
          points.push(Object.assign(this.pointOf(item), { level: index && item.getAttribute('data-level') === '2' ? 2 : 1 }));   // (data-level="2": a sub-point, as Slide view and imports write it)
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
        if (shown.some(part => element.contains(part)) || element.querySelector('aside.speaker-notes')) { Array.from(element.children).forEach(visit); return; }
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
        const scene = this.on && row.isConnected !== false && this.sceneOf(row);   // (a row drawn anew since is no longer where the caret is)
        if (!scene || scene === editor.selected || !scene.isConnected) return;
        this.commit();   // (what was typed goes into the slides first: leaving a slide may change it, and the rows are then drawn again)
        if (!scene.isConnected) return;
        this.shown = scene;
        editor.select(scene);
      }, 150);
    },
    /** The slide a row belongs to (its title row's slide; a new slide not made yet: none). */
    sceneOf(row) {
      let title = row;
      while (title && title.dataset.level !== '0') title = title.previousElementSibling;
      const ref = title && this.refs.get(title);
      return ref && ref.nodeType === Node.ELEMENT_NODE ? ref : null;
    },

