//@ Section 20f: slideChapters, the chapters of the slide list as sections (round 254): a head over each chapter's first slide (fold, name, count; a thin list shows an accent tick with the name as its tooltip), folds kept per presentation in this browser, rename (double-click or F2), move a chapter (drag its head, Alt+Shift+↑/↓), ← and → fold and open. Pure helpers chapterRunsOf, chapterRunAt, chapterMoveTarget, chapterDropIndex.
//@ uses: editor, editorLanguages, ui, announce, showToast, escapeHtml, DECK_ID, runSafely, slideGaps (from 17-editor-core-editor, 17-editor-languages, 03c-interface, 02-state, 03-helpers, 20f-editor-slide-gaps)
//@ where: editor-only
  /* ---- Chapters as sections of the slide list (round 254) ----
     A chapter is a run of slides with the same data-title (editor.chapterRuns); nothing new is written in the file. The head is drawn inside the line of the chapter's
     first slide (the list's options stay one per slide, so every slide keeps its index) and is hidden from screen readers: the slide's own name says the chapter,
     its size and whether it is folded, and the keys do what the head does (← folds, → opens, F2 renames, Alt+Shift+↑/↓ moves the chapter). */
  /** The runs of `keys` (one chapter key per slide, in order): [{ first, last }] with the indexes of each run's first and last slide. */
  function chapterRunsOf(keys) {
    const runs = [];
    keys.forEach((key, index) => { const run = runs[runs.length - 1]; if (run && keys[run.last] === key) run.last = index; else runs.push({ first: index, last: index }); });
    return runs;
  }
  /** The position in `runs` of the run that holds slide `index`; -1 when none does. */
  function chapterRunAt(runs, index) { return runs.findIndex(run => index >= run.first && index <= run.last); }
  /** Where run `at` of `runs` goes when moved one chapter up (`step` -1) or down (+1): the index of the slide it goes before (the slide count: to the end); -1 when it cannot move. */
  function chapterMoveTarget(runs, at, step) {
    const other = runs[at + step];
    if (!runs[at] || !other) return -1;
    return step < 0 ? other.first : other.last + 1;
  }
  /** A drop of a chapter before slide `index` (the slide count: at the end), moved to the nearest chapter boundary of `runs`, so no other chapter is split. */
  function chapterDropIndex(runs, index) {
    const run = runs[chapterRunAt(runs, index)];
    if (!run || index === run.first) return index;
    return index - run.first <= run.last + 1 - index ? run.first : run.last + 1;
  }

  const slideChapters = {
    folded: null,   // the folded chapters: a Set of the names of their first slides (kept in this browser per presentation, never in the file)
    /** The key in this browser's storage for the folds of this presentation. */
    storageKey() { return DECK_ID + '-deck.editorChapterFolds'; },
    /** The folded chapters, read once from this browser. */
    folds() {
      if (!this.folded) { this.folded = new Set(); try { (JSON.parse(localStorage.getItem(this.storageKey()) || '[]') || []).forEach(name => this.folded.add(String(name))); } catch (e) { /* none kept */ } }
      return this.folded;
    },
    /** Keeps the folds in this browser. */
    remember() { try { localStorage.setItem(this.storageKey(), JSON.stringify(Array.from(this.folds()))); } catch (e) { /* not kept */ } },
    /** The runs of the slides of the editor's model (chapterRunsOf on their chapter keys). */
    runs() { return chapterRunsOf(editor.modelScenes().map(scene => scene.getAttribute('data-title') || scene.getAttribute('data-name'))); },
    /** Per slide of `scenes` (with `chapters`, editor.chapterRuns): '' shown, 'folded' (the first slide of a folded chapter) or 'hidden' (folded away). The open slide (`openAt`) is
        never folded away: its chapter opens again. */
    statesOf(scenes, chapters, openAt) {
      const folds = this.folds(), states = scenes.map(() => '');
      let opened = false;
      chapters.forEach((chapter, first) => {
        if (!chapter.text) return;
        const name = scenes[first].getAttribute('data-name'), last = first + chapter.size - 1;
        if (!folds.has(name)) return;
        if (openAt > first && openAt <= last) { folds.delete(name); opened = true; return; }
        states[first] = 'folded';
        for (let at = first + 1; at <= last; at++) states[at] = 'hidden';
      });
      if (opened) this.remember();
      return states;
    },
    /** Folds (`open` false) or opens the chapter of slide `index`; the open slide inside a chapter being folded gives way to its first slide. True when something changed. */
    fold(index, open) {
      const runs = this.runs(), run = runs[chapterRunAt(runs, index)], scenes = editor.modelScenes();
      if (!run || run.last === run.first) return false;
      const name = scenes[run.first].getAttribute('data-name'), folds = this.folds();
      if (folds.has(name) === !open) return false;
      if (open) folds.delete(name); else folds.add(name);
      this.remember();
      const openAt = scenes.indexOf(editor.selected);
      if (!open && openAt > run.first && openAt <= run.last) editor.select(scenes[run.first]);
      editor.renderSlideList();
      announce(ui(open ? 'editor.chapterOpened' : 'editor.chapterFolded', { title: editorLanguages.titleOf(scenes[run.first]) || name, count: run.last - run.first + 1 }), true);
      requestAnimationFrame(() => runSafely('slide gaps', () => slideGaps.refresh()));
      return true;
    },
    /** The next slide line on show from `index` one step (`step` -1 or +1) along the list: folded-away slides are passed; -1 when there is none. */
    shownStep(index, step) {
      const items = editor.element.querySelector('.editor-slide-list').children;
      for (let at = index + step; at >= 0 && at < items.length; at += step) if (!items[at].classList.contains('is-folded-away')) return at;
      return -1;
    },
    /** The slides of the chapter of slide `index` ([] when none). */
    runScenes(index) {
      const runs = this.runs(), run = runs[chapterRunAt(runs, index)];
      return run ? editor.modelScenes().slice(run.first, run.last + 1) : [];
    },
    /** Moves the chapter of slide `index` one chapter up (`step` -1) or down (+1), as one undo step "Move chapter"; false when it cannot move. */
    move(index, step) {
      const runs = this.runs(), at = chapterRunAt(runs, index), to = chapterMoveTarget(runs, at, step);
      if (to < 0) return false;
      const scenes = editor.modelScenes();
      this.moveRun(scenes.slice(runs[at].first, runs[at].last + 1), scenes[to] || null);
      announce(ui('editor.chapterMovedTo', { number: editor.modelScenes().indexOf(scenes[runs[at].first]) + 1 }), true);
      return true;
    },
    /** Moves the slides `run` (a chapter) before `target` (null: to the end), as one undo step "Move chapter"; a fold stays with the chapter. */
    moveRun(run, target) {
      if (!run.length || run.includes(target)) return;
      const label = editor.nextLabel;
      editor.nextLabel = ui('editor.historyMoveChapter');
      try { editor.moveSlide(run, target); } finally { editor.nextLabel = label; }
    },
    /** A chapter dropped before slide `index` of the list (the slide count: at the end): the slide it goes before, at the nearest chapter boundary (null: to the end). */
    dropTarget(index, run) {
      const scenes = editor.modelScenes(), keys = scenes.map(scene => run.includes(scene) ? '\u0000moving' : scene.getAttribute('data-title') || scene.getAttribute('data-name'));
      const at = chapterDropIndex(chapterRunsOf(keys), index);
      return scenes[at] || null;
    },
    /** The keys of the slide list on slide `index` (event `event`): ← folds its chapter, → opens it, F2 renames it, Alt+Shift+↑/↓ moves it; true when the key was one of them. */
    onKey(event, index) {
      const ctrl = event.ctrlKey || event.metaKey;
      let done = false;
      if (event.altKey && event.shiftKey && !ctrl && ['ArrowUp', 'ArrowDown'].includes(event.key)) { this.move(index, event.key === 'ArrowUp' ? -1 : 1); done = true; }
      else if (event.altKey || ctrl || event.shiftKey) return false;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { this.fold(index, event.key === 'ArrowRight'); done = true; }
      else if (event.key === 'F2') { this.rename(index); done = true; }
      if (!done) return false;
      event.preventDefault();
      event.stopPropagation();
      requestAnimationFrame(() => { const line = editor.element.querySelector('.editor-slide-list > li[tabindex="0"]'); if (line && !editor.element.querySelector('.editor-chapter-rename')) line.focus({ preventScroll: false }); });
      return true;
    },
    /** True when slide `index` can start a chapter of its own: it is not the first slide of its chapter already. */
    canStartAt(index) {
      const runs = this.runs(), run = runs[chapterRunAt(runs, index)];
      return !!run && index > run.first;
    },
    /** Start a new chapter here (round 256, the slide menu): slide `index` and the rest of its chapter get a new chapter name ("New chapter", in the slide language), one undo step; then the name can be typed. */
    startHere(index) {
      const runs = this.runs(), run = runs[chapterRunAt(runs, index)], scenes = editor.modelScenes();
      if (!run || index <= run.first) { showToast(ui('editor.chapterStartsHere')); return; }
      const word = editor.sampleWord('New chapter', editorLanguages.originalCode()) || 'New chapter', taken = new Set(scenes.map(scene => scene.getAttribute('data-title')));
      let title = word;
      for (let number = 2; taken.has(title); number++) title = word + ' ' + number;
      const moving = scenes.slice(index, run.last + 1);
      editor.nextLabel = ui('editor.historyChapterStart');
      const translated = editorLanguages.list().map(({ code }) => [code, editor.sampleWord('New chapter', code)]);
      try {
        editor.edit(() => moving.forEach(scene => {
          editor.changedNodes.add(scene);
          scene.setAttribute('data-title', title);
          translated.forEach(([code, name]) => {   // (the old chapter's translated name does not name the new one)
            if (name) scene.setAttribute('data-tr-' + code, name + title.slice(word.length)); else scene.removeAttribute('data-tr-' + code);
          });
        }));
      } finally { editor.nextLabel = null; }
      announce(ui('editor.chapterStarted'), true);
      requestAnimationFrame(() => runSafely('chapter name', () => this.rename(index)));   // (its name typed at once; F2 renames it later)
    },
    /** Rename: a field over the head of the chapter of slide `index` (or over its line); Enter or leaving it renames every slide of the chapter (one undo step), Esc keeps the name;
        Enter on an emptied field clears the chapter's name (as emptying the Slide tab's Chapter field), leaving it empty keeps the name. */
    rename(index) {
      const list = editor.element.querySelector('.editor-slide-list'), host = list.parentElement, runs = this.runs(), run = runs[chapterRunAt(runs, index)];
      if (!run) return;
      host.querySelectorAll('.editor-chapter-rename').forEach(old => old.remove());
      const scenes = editor.modelScenes(), first = scenes[run.first], line = list.children[run.first], head = line && (line.querySelector('.editor-chapter-head') || line);
      if (!head) return;
      head.scrollIntoView({ block: 'nearest' });   // (round 255: measured where it shows)
      const field = document.createElement('input');
      field.className = 'editor-chapter-rename';
      field.lang = editorLanguages.code() || editorLanguages.originalCode();   // (the chapter's name is slide words, in the language shown)
      field.value = editorLanguages.titleOf(first) || first.getAttribute('data-title') || '';
      const initial = field.value;
      field.setAttribute('aria-label', (run.last === run.first ? ui('editor.chapterRenameLabelOne') : ui('editor.chapterRenameLabel', { count: run.last - run.first + 1 })));
      const box = head.getBoundingClientRect(), hostBox = host.getBoundingClientRect();
      const left = Math.max(2, Math.round(box.left - hostBox.left - host.clientLeft));
      Object.assign(field.style, { left: left + 'px', top: Math.round(box.top + box.height / 2 - 14 - hostBox.top - host.clientTop + host.scrollTop) + 'px', width: Math.max(96, Math.min(host.clientWidth - left - 2, Math.max(160, Math.round(box.width)))) + 'px' });
      host.appendChild(field);
      let finished = false;
      const finish = (keep, byKey) => {
        if (finished) return;
        finished = true;
        const value = field.value.replace(/[^\S\u00a0\u202f]+/g, ' ').trim();   // (non-breaking spaces stay: French spacing)
        field.remove();
        if (keep && field.value !== initial && (value || byKey)) runSafely('rename chapter', () => this.renameRun(first, value));
        const back = editor.element.querySelector('.editor-slide-list > li[tabindex="0"]');
        if (back && (byKey || !document.activeElement || document.activeElement === document.body)) back.focus({ preventScroll: true });   // (round 255: a click elsewhere keeps the keyboard where it went)
      };
      field.addEventListener('keydown', event => {
        event.stopPropagation();   // (the editor's keys stay out of the field)
        if (event.key === 'Enter') { event.preventDefault(); finish(true, true); } else if (event.key === 'Escape') { event.preventDefault(); finish(false, true); }
      });
      field.addEventListener('blur', () => setTimeout(() => finish(true, false)));   // (after the blur: the keyboard's new place is known)
      field.focus();
      field.select();
    },
    /** Gives every slide of the chapter of slide `scene` the name `value` (its data-title, in the language shown; '' clears it), as one undo step "Rename chapter"; a name the chapter
        before or after has joins them, said in a toast with Undo (not in a translation: the chapters are the original's, round 255). */
    renameRun(scene, value) {
      const scenes = editor.modelScenes(), runs = this.runs(), at = chapterRunAt(runs, scenes.indexOf(scene)), run = runs[at];
      if (!run) return;
      const slides = scenes.slice(run.first, run.last + 1), first = slides[0];
      if (slides.every(scene => (editorLanguages.titleOf(scene) || '') === value)) return;
      const label = editor.nextLabel, wasFolded = this.folds().has(first.getAttribute('data-name'));
      const neighbour = value && !editorLanguages.code() && [runs[at - 1], runs[at + 1]].find(other => other && (editorLanguages.titleOf(scenes[other.first]) || '') === value);   // (round 254: the same name as the chapter next to it makes one chapter of both)
      editor.nextLabel = ui('editor.historyRenameChapter');
      try { editor.edit(() => slides.forEach(slide => { editorLanguages.writeTitle(slide, value, 'chapter'); editor.changed(slide); }), { node: first }); } finally { editor.nextLabel = label; }
      if (wasFolded) { this.folds().add(first.getAttribute('data-name')); this.remember(); }
      if (neighbour) editor.undoToast(ui('editor.chapterJoined', { name: value }));
    },
    /** The Slide tab's choice of what its Chapter field renames: the whole chapter or only this slide (round 254); '' for a chapter of one slide. A slide still named after its layout (`placeholder`) renames only itself at first. */
    titleScopeHtml(scene, placeholder) {
      const runs = this.runs(), run = runs[chapterRunAt(runs, editor.modelScenes().indexOf(scene))];
      if (!run || run.last === run.first) return '';
      const option = (value, key, chosen) => '<option value="' + value + '"' + (chosen ? ' selected' : '') + '>' + escapeHtml(ui(key, { count: run.last - run.first + 1 })) + '</option>';
      return '<label class="editor-field editor-title-scope"><span>' + escapeHtml(ui('editor.titleScope')) + '</span><select data-title-scope>' + option('chapter', 'editor.titleScopeChapter', !placeholder) + option('slide', 'editor.titleScopeSlide', placeholder) + '</select></label>';
    },
    /** The Slide tab's Chapter field changed to `value`: the whole chapter is renamed, or only this slide when `choice` (the select of titleScopeHtml) says so or the name is emptied; one undo step. */
    retitle(scene, value, choice) {
      const name = String(value).replace(/[^\S\u00a0\u202f]+/g, ' ').trim();
      if (name && !(choice && choice.value === 'slide')) { this.renameRun(scene, name); return; }
      editor.edit(() => editorLanguages.writeTitle(scene, name ? name : value), { node: scene });
    },
    /** Once a slide list: a press on a chapter's fold (a thin list: its tick) opens or folds it, a double-click on its head renames it; a press on the head is remembered, so a drag from it moves the whole chapter. */
    attach(list) {
      if (!list || list.chapterHeads) return;
      list.chapterHeads = true;
      list.addEventListener('pointerdown', event => { list.pressedHead = event.target.closest && event.target.closest('.editor-chapter-head'); }, true);
      list.addEventListener('click', event => {
        const thin = editor.element.classList.contains('is-thin-list');   // (round 255: a thin list's tick is the whole head: a click on it folds or opens)
        const fold = event.target.closest && event.target.closest(thin ? '.editor-chapter-head' : '.editor-chapter-fold'), item = fold && fold.closest('li[data-index]');
        if (!item) return;
        event.preventDefault();
        event.stopImmediatePropagation();   // (not also: open the slide)
        this.fold(Number(item.dataset.index), item.classList.contains('is-folded'));
      }, true);
      list.addEventListener('dblclick', event => {
        const head = event.target.closest && event.target.closest('.editor-chapter-head'), item = head && head.closest('li[data-index]');
        if (!item || (event.target.closest('.editor-chapter-fold'))) return;
        event.preventDefault();
        this.rename(Number(item.dataset.index));
      });
    },
  };
