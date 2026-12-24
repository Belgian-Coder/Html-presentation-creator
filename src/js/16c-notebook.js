//@ Section 16c: audienceNotebook, a viewer's bookmarks and private notes, exported as Markdown or HTML.
//@ uses: deck, scenes, stepsOf, mainSlideCount, DEFAULT_TITLE, state, isBackupSlide, runSafely, currentScene, titleOf, slideHeadingOf, storage, escapeHtml, hasEditor, markInterface, showToast, ui, applyInterfaceTexts, sync, slideComponents, goToSlide, modalWindow, isKey, downloadFile, readingView, phoneView, phoneClickText, CONFIG, fileSlug, fileStem, outputStem, pageFileStem, boothMode, isTouchScreen, slideWordsHtml, uiHtml (from 02-state, 03-helpers, 03c-interface, 04-texts, 05-sync, 07-cover-title, 08-navigation, 09-controls-modal, 09-controls-input, 13-files-import, 16c-reading-view, 01-config, 16-booth-captions, 04b-languages, 16c-phone-view)
//@ where: shared
  /** The style sheet of the notebook's exported web page (audienceNotebook.html). */
  const NOTEBOOK_PAGE_CSS = 'body { margin: 0 auto; max-width: 44rem; padding: 2rem 1.25rem; font: 1.05rem/1.6 system-ui, sans-serif; color: #1c1c21; background: #fff; } ' +
    'h1 { font-size: 2.2rem; line-height: 1.15; letter-spacing: -.02em; } h2 { font-size: 1.25rem; margin: 0 0 .25rem; } ' +
    'section { margin: 1.25rem 0; padding: 1rem 1.25rem; border: 1px solid #d7d8de; border-radius: 14px; } ' +
    'blockquote { margin: .75rem 0 0; padding: .25rem 1rem; border-left: 4px solid #0b57d0; background: #f2f3f6; border-radius: 0 10px 10px 0; } ' +
    'a { color: #0b57d0; } @media screen and (prefers-color-scheme: dark) { body { color: #ececf1; background: #15161a; } section { border-color: #3a3c46; } blockquote { background: #22242b; border-left-color: #8ab4f8; } a { color: #8ab4f8; } } @media print { section { break-inside: avoid; } }';

  /** The audience notebook: bookmarks and private notes of a viewer, kept in this browser for this deck id. */
  const audienceNotebook = {
    KEY: CONFIG.storageKeys.notebook,
    dialog: null,
    spotOpen: null,      // the slide and click the window's note field belongs to
    saveTimer: 0,

    /** Only a viewer has it: a copy without the editor (not the window of a presenter, not a review copy: it has its comment bar), and the reading window.
        Never a kiosk (?booth=): the next visitor would see the notes of the one before. */
    available() { return !boothMode.kiosk && (sync.view === 'reading' || (!hasEditor() && !sync.isAudience && !presenter.panel && !deck.hasAttribute('data-review'))); },
    /** True while the window is open. */
    isOpen() { return !!this.dialog && !this.dialog.hidden; },
    /** True when this browser keeps what is written (not blocked, not a private window that forgets it). */
    persists() {
      try { localStorage.setItem(this.KEY + '.test', '1'); localStorage.removeItem(this.KEY + '.test'); return true; } catch (e) { return false; }
    },
    /** True when the last write of the notebook did not reach the browser's storage. */
    lost() { return !!storage.unsaved && storage.unsaved.has(this.KEY); },
    /** The kept items, oldest slide first: [{ name, step, title, marked, note, at }]. */
    items() {
      if (this.persists()) storage.forget(this.KEY);   // (another window of this viewer may have written meanwhile)
      const data = storage.read(this.KEY);
      const list = data && Array.isArray(data.items) ? data.items : [];
      const place = item => { const at = scenes.findIndex(scene => scene.dataset.name === item.name); return at < 0 ? scenes.length : at; };
      const marked = new Set();   // (round 306: one bookmark per slide; an older list with several keeps the first, a note stays)
      return list.filter(item => item && typeof item.name === 'string' && item.name).map(item => ({
        name: item.name, step: Math.max(0, Math.round(Number(item.step) || 0)), title: String(item.title || item.name), marked: item.marked === true,
        note: typeof item.note === 'string' ? item.note : '', at: String(item.at || ''),
      })).sort((first, second) => place(first) - place(second) || first.step - second.step)
        .map(item => { if (item.marked && marked.has(item.name)) item.marked = false; else if (item.marked) marked.add(item.name); return item; })
        .filter(item => item.marked || item.note.trim());
    },
    /** Keeps the notebook list in this browser. */
    write(list) { storage.write(this.KEY, list.length ? { version: 1, items: list } : null); },
    /** The notebook item of a slide spot, if there is one. */
    find(list, spot) { return spot ? list.find(item => item.name === spot.name && item.step === spot.step) || null : null; },
    /** True when the spot's slide has a bookmark (round 306: one bookmark per slide, at whichever click it was set). */
    isMarked(spot) { return !!spot && this.items().some(item => item.name === spot.name && item.marked); },
    /** The slide and click the viewer is on. */
    spot() {
      if (sync.view === 'reading') return readingView.spot();
      const scene = currentScene();
      return scene ? { name: scene.dataset.name, step: state.step } : null;
    },
    /** The title of a slide, in the language shown: the same name the controls and the slide list give it (titleOf). */
    titleOf(name) {
      const scene = scenes.find(candidate => candidate.dataset.name === name);
      return scene ? titleOf(scene) : name;
    },
    /** The slide's own heading ("See it"), not its chapter's title: what the viewer reads on the slide (the chapter's title when the slide has no heading). */
    headingOf(name) {
      const scene = scenes.find(candidate => candidate.dataset.name === name);
      return scene ? slideHeadingOf(scene) : name;
    },
    /** "3. Key numbers" (with "click 2" after a click): how an item is named in the list and in the files. `asHtml`: HTML, the title in a span with the slides' language. */
    label(item, heading, asHtml) {   // (heading: the slide's own heading, not its chapter title)
      const at = scenes.findIndex(scene => scene.dataset.name === item.name);
      const title = at >= 0 ? (heading ? this.headingOf(item.name) : this.titleOf(item.name)) : item.title;
      const before = at >= 0 ? (isBackupSlide(at) ? ui('counter.backup', { number: at - mainSlideCount + 1, total: scenes.length - mainSlideCount }).replace(/\s*\/.*$/, '') : String(at + 1)) + '. ' : '';
      const after = item.step > 0 ? ' (' + (at >= 0 ? phoneClickText(item.step, stepsOf(scenes[at])) : ui('notebook.click', { number: item.step })) + ')' : '';
      if (asHtml) return escapeHtml(before) + (title ? slideWordsHtml(title) : '') + escapeHtml(after);   // (the title alone gets the slides' language, also when it reads like the number)
      return before + title + after;
    },
    /** Keeps one item changed: marked and note (a spot with neither goes). */
    change(spot, values) {
      if (!spot) return;
      const list = this.items();
      let item = this.find(list, spot);
      if (!item) { item = { name: spot.name, step: spot.step, title: this.titleOf(spot.name), marked: false, note: '', at: '' }; list.push(item); }
      Object.assign(item, values, { title: this.titleOf(spot.name), at: new Date().toISOString() });
      this.write(list.filter(entry => entry.marked || entry.note.trim()));
      if (this.lost() && !this.isOpen()) showToast(ui('notebook.notSaved'));   // (no window with its warning line: say it here)
      readingView.refreshMarks();
      phoneView.paintMarks();   // (the phone's progress bar stars, and its ⋯ list counts again when it opens)
      if (this.isOpen()) this.render();
    },
    /** R: bookmarks the slide and click (again: takes the bookmark away). */
    toggleBookmark(spot) {
      spot = spot || this.spot();
      if (!spot) return;
      const marked = this.isMarked(spot);
      if (marked) this.items().filter(item => item.name === spot.name && item.marked).forEach(item => this.change({ name: item.name, step: item.step }, { marked: false }));   // (the slide's bookmark goes, at whatever click it was set)
      else this.change(spot, { marked: true });
      const title = this.headingOf(spot.name);   // (the slide's own heading, as My notes names it)
      const message = this.lost() ? ui('notebook.notSaved') : ui(marked ? 'notebook.bookmarkRemoved' : 'notebook.bookmarkAdded', { title });
      showToast(message);   // (a screen reader hears it, too)
    },
    /** N and R in a view-only copy. True when the key was used. */
    onKey(event) {
      if (!this.available()) return false;
      if (isKey(event, 'notebook')) { event.preventDefault(); if (!event.repeat) this.open(true); return true; }
      if (isKey(event, 'bookmark')) { event.preventDefault(); if (!event.repeat) this.toggleBookmark(); return true; }
      return false;
    },

    /** The window: the note for this slide, the list of everything kept, the files. */
    open(focusNote) {
      if (!this.available()) return;
      if (!this.dialog) this.build();
      this.spotOpen = this.spot();
      this.render();
      if (narratedPlay.on && !narratedPlay.paused) { narratedPlay.togglePause(); this.held = true; }   // (the narration waits while the note is typed)
      modalWindow.show(this.dialog, this.dialog.querySelector(focusNote && this.spotOpen ? '.notebook-text' : '.notebook-card'));
    },
    /** Closes the notebook after keeping the note being typed. */
    close() {
      if (!this.isOpen()) return;
      this.flushNote();
      modalWindow.hide(this.dialog);
      if (this.held) { this.held = false; if (narratedPlay.on && narratedPlay.paused) narratedPlay.togglePause(); }
      if (this.lost()) showToast(ui('notebook.notSaved'));
    },
    /** Builds the notebook dialog once. */
    build() {
      const element = this.dialog = document.createElement('div');
      element.className = 'notebook';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'notebookTitle');
      modalWindow.wire(element, () => this.close());   // (the keys belong to the window while it is open: the slides stay where they are)
      element.innerHTML =
        '<div class="notebook-card" tabindex="-1">' +
          '<div class="notebook-bar"><h2 id="notebookTitle" data-ui="notebook.title"></h2><button type="button" class="notebook-close close-x" data-ui-title="dialog.close" data-ui-aria-label="dialog.close"></button></div>' +
          '<p class="notebook-note" data-ui="notebook.note"></p>' +
          '<p class="notebook-warn" data-ui="notebook.notSaved" hidden></p>' +
          '<section class="notebook-here"><h3 class="notebook-here-title"></h3>' +
            '<label class="notebook-field"><span data-ui="notebook.noteLabel"></span><textarea class="notebook-text" rows="4" maxlength="2000" data-ui-placeholder="notebook.notePlaceholder"></textarea></label>' +
            '<div class="notebook-actions"><button type="button" class="notebook-mark" aria-pressed="false"></button></div>' +
          '</section>' +
          '<section class="notebook-all"><h3 data-ui="notebook.list"></h3><p class="notebook-none" data-ui="notebook.none"></p><ul class="notebook-items"></ul>' +
            '<div class="notebook-actions"><button type="button" class="notebook-md" data-ui="notebook.downloadMd"></button><button type="button" class="notebook-html" data-ui="notebook.downloadHtml"></button></div>' +
          '</section>' +
        '</div>';
      deck.appendChild(element);
      applyInterfaceTexts(element);
      markInterface(element);
      element.addEventListener('click', event => { if (event.target === element) this.close(); });
      element.querySelector('.notebook-close').addEventListener('click', () => this.close());
      element.querySelector('.notebook-text').addEventListener('input', () => { this.typed = true; clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.flushNote(), 400); });
      window.addEventListener('pagehide', () => { if (this.isOpen()) this.flushNote(); });   // (a reload keeps the last words)
      element.querySelector('.notebook-mark').addEventListener('click', () => { this.flushNote(); this.toggleBookmark(this.spotOpen); });
      element.querySelector('.notebook-md').addEventListener('click', () => this.download('md'));
      element.querySelector('.notebook-html').addEventListener('click', () => this.download('html'));
    },
    /** Keeps the words typed in the note field now. */
    flushNote() {
      clearTimeout(this.saveTimer);
      if (!this.dialog || !this.spotOpen || !this.typed) return;   // (an untouched field never overwrites a note of another window)
      this.typed = false;
      const field = this.dialog.querySelector('.notebook-text');
      const item = this.find(this.items(), this.spotOpen);
      if (field.value.trim() === (item ? item.note.trim() : '')) return;   // (nothing changed)
      this.change(this.spotOpen, { note: field.value });
    },
    /** Draws the window: the field for the slide, the list. */
    render() {
      const element = this.dialog;
      if (!element) return;
      const list = this.items(), spot = this.spotOpen, here = this.find(list, spot);
      element.querySelector('.notebook-warn').hidden = this.persists() && !this.lost();
      const title = element.querySelector('.notebook-here-title');
      title.textContent = spot ? ui('notebook.thisSlide', { title: this.label({ name: spot.name, step: spot.step, title: this.titleOf(spot.name) }, true) }).replace(/(\d+\.) /, '$1\u00a0') : '';   // (the slide's number stays with its first word)
      element.querySelector('.notebook-here').hidden = !spot;
      const field = element.querySelector('.notebook-text');
      if (document.activeElement !== field || field.getAttribute('data-spot') !== (spot ? spot.name + '|' + spot.step : '')) { field.value = here ? here.note : ''; field.setAttribute('data-spot', spot ? spot.name + '|' + spot.step : ''); }
      const mark = element.querySelector('.notebook-mark');
      const marked = this.isMarked(spot);   // (a quiet toggle: "☆ Bookmark this slide", pressed "★ Bookmarked"; round 306: the slide's bookmark, at any click)
      mark.setAttribute('aria-pressed', String(marked));
      mark.innerHTML = '<span aria-hidden="true">' + (marked ? '★' : '☆') + '</span> ' + escapeHtml(ui('notebook.bookmark'));   // (round 298: the name stays the same; aria-pressed and the star say the state)
      const none = element.querySelector('.notebook-none');
      none.hidden = list.length > 0;
      const noneKey = isTouchScreen() ? 'notebook.noneTouch' : 'notebook.none';   // (a finger has no R or N key)
      if (none.getAttribute('data-ui') !== noneKey || !none.textContent) { none.setAttribute('data-ui', noneKey); none.textContent = ui(noneKey); }
      element.querySelector('.notebook-md').disabled = element.querySelector('.notebook-html').disabled = !list.length;
      element.querySelector('.notebook-items').replaceChildren(...list.map(item => {
        const row = document.createElement('li');
        const head = document.createElement('div');
        head.className = 'notebook-item-title';
        head.textContent = (item.marked ? '★ ' : '') + this.label(item, true);
        row.appendChild(head);
        if (item.note.trim()) { const text = document.createElement('p'); text.className = 'notebook-item-note'; text.textContent = item.note; row.appendChild(text); }
        const buttons = document.createElement('div');
        buttons.className = 'notebook-actions';
        const make = (key, action, disabled) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = ui(key); button.setAttribute('aria-label', labelValue(ui(key), this.label(item, true))); button.disabled = !!disabled; button.addEventListener('click', action); buttons.appendChild(button); return button; };
        make('notebook.go', () => this.jump(item), !scenes.some(scene => scene.dataset.name === item.name));
        make(item.note.trim() ? 'notebook.edit' : 'notebook.addNote', () => { this.flushNote(); this.spotOpen = { name: item.name, step: item.step }; this.render(); this.dialog.querySelector('.notebook-text').focus(); });
        make('notebook.remove', () => { if (this.spotOpen && this.spotOpen.name === item.name && this.spotOpen.step === item.step) { clearTimeout(this.saveTimer); this.typed = false; } else this.flushNote(); this.change({ name: item.name, step: item.step }, { marked: false, note: '' }); });
        row.appendChild(buttons);
        return row;
      }));
    },
    /** Go to the slide of an item: a view-only copy shows it (at its click), the reading view shows its page. */
    jump(item) {
      const index = scenes.findIndex(scene => scene.dataset.name === item.name);
      if (index < 0) return;
      this.close();
      if (sync.view === 'reading') { readingView.show(index); return; }
      if (index > state.currentIndex && narratedLesson.holdsAnswer() && !narratedLesson.progress.seen.includes(item.name)) { narratedLesson.showPrompt(true); return; }   // (an open quiz is answered or skipped first)
      if (index === state.currentIndex) { runSafely('slide components', () => slideComponents.leave(currentScene())); state.currentIndex = -1; }   // (the same slide: it comes on again at the click)
      goToSlide(index, false, item.step > 0 ? { step: item.step, media: null } : undefined);
    },

    /** This page's own file name, as it stands in the address ('' for a page without one, such as a copy opened from memory). */
    pageFile() { const last = location.pathname.split('/').pop() || ''; return /\.html?$/i.test(last) ? last : ''; },
    /** The link to a slide of this file, relative ("Talk.html#slide-name"): no folder, so no user name in it, and it works next to the file it was shared with. */
    link(item) { return this.pageFile() + '#' + encodeURIComponent(item.name); },
    /** The start of the saved file's name: this file's name ("Talk-Q4" -> "Talk-Q4-notes"), else (a default name or none) the talk's title. */
    fileBase() { return pageFileStem() || fileStem(shownTitle(), 60); },
    /** Words as plain Markdown text: the characters Markdown or HTML would act on get a backslash (a line that would start a list too). */
    mdText(text) {
      return String(text).replace(/[\\`*_\[\]<>#~|&!]/g, '\\$&').replace(/^(\s*)([-+])(\s)/, '$1\\$2$3').replace(/^(\s*\d+)([.)])(\s)/, '$1\\$2$3');
    },
    /** "Made on {date}. 3 items." (1 item: its own words). */
    madeText(date, count) { return ui(count === 1 ? 'notebook.docMadeOne' : 'notebook.docMadeMany', { date, count }); },
    /** The notes as Markdown: the title, then each slide with its link and note. */
    markdown(list) {
      const date = new Date().toLocaleDateString('en', { dateStyle: 'long' });
      const lines = ['# ' + this.mdText(ui('notebook.docTitle', { title: shownTitle() })), '', this.mdText(this.madeText(date, list.length)), ''];
      list.forEach(item => {
        lines.push('## ' + (item.marked ? '★ ' : '') + this.mdText(this.label(item, true).replace(/\s+/g, ' ')), '', '[' + this.mdText(ui('notebook.docLink')) + '](' + this.link(item).replace(/[()]/g, bracket => bracket === '(' ? '%28' : '%29') + ')', '');
        if (item.note.trim()) lines.push(...item.note.trim().split(/\r?\n/).map(line => '> ' + this.mdText(line)), '');
      });
      return lines.join('\n');
    },
    /** The notes as a small web page. */
    html(list) {
      const date = new Date().toLocaleDateString('en', { dateStyle: 'long' });   // (an English sentence: an English date)
      const title = ui('notebook.docTitle', { title: shownTitle() });
      const body = list.map(item => '<section>\n<h2>' + (item.marked ? '<span aria-label="' + escapeHtml(ui('notebook.docBookmark')) + '">★</span> ' : '') + this.label(item, true, true) + '</h2>\n<p><a href="' + escapeHtml(this.link(item)) + '">' + escapeHtml(ui('notebook.docLink')) + '</a></p>\n' +
        (item.note.trim() ? '<blockquote>' + item.note.trim().split(/\r?\n/).map(line => escapeHtml(line)).join('<br>\n') + '</blockquote>\n' : '') + '</section>').join('\n');
      return '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + escapeHtml(title) + '</title>\n' +   // (an English page: the talk's words say their own language)
        '<style>' + NOTEBOOK_PAGE_CSS + '</style>\n</head>\n<body>\n' +
        '<h1>' + uiHtml('notebook.docTitle', { title: shownTitle() }) + '</h1>\n<p>' + escapeHtml(this.madeText(date, list.length)) + '</p>\n' + body + '\n</body>\n</html>\n';
    },
    /** Downloads the notes as Markdown ('md') or a web page ('html'). */
    download(kind) {
      this.flushNote();
      const list = this.items();
      if (!list.length) { showToast(ui('notebook.exportNone')); return; }
      const fileName = outputStem(this.fileBase(), 'notes') + '.' + kind;
      downloadFile(fileName, kind === 'md' ? this.markdown(list) : this.html(list), kind === 'md' ? 'text/markdown;charset=utf-8' : 'text/html;charset=utf-8');
      showToast(ui('notebook.exported', { file: fileName }));
    },
  };

