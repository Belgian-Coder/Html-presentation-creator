//@ Section 16c: readingView settings, pause following and audienceNotebook, second half of 16c-reading-notebook.
//@ inside: const readingView = { ... } (from 16c-reading-notebook; the object ends here)
//@ uses: escapeHtml, state, scenes, deck, deckLanguages, sync, showToast, titleOf (from 03-helpers, 02-state, 04b-languages, 05-sync, 09-controls-input, 13-settings)
//@ where: shared
    /** Size and colours of the page. */
    apply() {
      if (!this.box) return;
      this.box.classList.remove('is-light', 'is-dark', 'is-contrast');
      this.box.classList.add('is-' + this.theme);
      this.box.style.setProperty('--rv-scale', String(this.SCALES[this.scaleAt]));
      this.box.querySelector('.rv-size').textContent = ui('readview.size', { percent: Math.round(this.SCALES[this.scaleAt] * 100) });
      this.box.querySelector('.rv-smaller').disabled = this.scaleAt === 0;
      this.box.querySelector('.rv-bigger').disabled = this.scaleAt === this.SCALES.length - 1;
    },
    save() { storage.write(this.KEY, { scaleAt: this.scaleAt, theme: this.theme }); },
    resize(direction) { this.scaleAt = clamp(this.scaleAt + direction, 0, this.SCALES.length - 1); this.apply(); this.save(); },
    cycleTheme() {
      this.theme = this.THEMES[(this.THEMES.indexOf(this.theme) + 1) % this.THEMES.length];
      this.box.querySelector('.rv-theme').value = this.theme;
      this.apply();
      this.save();
    },

    /** The slide this window shows now. */
    shownIndex() { return this.following ? state.currentIndex : this.limited(this.pinned); },
    /** True when this window is tied to a talk (a presenting window is or was behind it): it then never shows more than the audience has seen. */
    linked() { return !!peerWindow() || this.hadPeer; },
    /** A slide number held back to the live slide while tied to a talk (a pause only goes back, never ahead). */
    limited(index) { return this.linked() && state.currentIndex >= 0 ? Math.min(index, state.currentIndex) : index; },
    /** True when the page shows the live slide: following, or paused on the slide the talk is on (then its clicks are the live ones). */
    onLive(index) { return (this.following || this.linked()) && index === state.currentIndex; },
    /** The slide and click the viewer is on (a note or a bookmark belongs to it): { name, step }. */
    spot() {
      const index = this.shownIndex();
      return index >= 0 && scenes[index] ? { name: scenes[index].dataset.name, step: this.onLive(index) ? state.step : 0 } : null;
    },
    /** Pause following: this viewer stays on the slide that is on screen while the talk goes on. */
    pause() {
      if (!this.following || state.currentIndex < 0) return;
      this.following = false;
      this.pinned = state.currentIndex;
      this.update();
      announce(ui('readview.pausedAnnounce'), true);
      this.focusPage();
    },
    /** Back to live: the page follows the talk again. */
    backToLive() {
      if (this.following) return;
      this.following = true;
      this.update();
      announce(ui('readview.liveAnnounce'), true);
      this.focusPage();
    },
    /** Paused: one slide on (direction 1) or back (-1), slides left out passed over. */
    move(direction) {
      if (this.following) return;
      let index = this.limited(this.pinned) + direction;
      while (index >= 0 && index < scenes.length && isSkipped(scenes[index])) index += direction;
      if (index < 0 || index >= scenes.length || index !== this.limited(index)) return;   // (tied to a talk: not ahead of the live slide)
      this.show(index);
    },
    /** Shows one slide of its own (the notebook's jump, Previous and Next): the viewer is paused there. */
    show(index) {
      this.following = false;
      this.pinned = this.limited(clamp(index, 0, scenes.length - 1));
      this.update();
      this.focusPage();
    },
    focusPage() { if (this.box) this.box.querySelector('.rv-page').focus({ preventScroll: true }); },

    /** The talk moved (slide, click, language): draws the page again, a moment later so the slide's own marks are in place. */
    update() {
      if (!this.box || state.currentIndex < 0) return;
      stage.querySelectorAll('video, audio').forEach(media => { media.muted = true; });   // (this window reads: the slide's own sound stays in the talk's window)
      if (this.pinned < 0) this.pinned = state.currentIndex;
      const key = [this.shownIndex(), this.onLive(this.shownIndex()) ? state.step : 'p', deckLanguages.code].join(':');
      this.updateStatus();
      if (key === this.renderedKey) return;
      this.renderedKey = key;
      clearTimeout(this.drawTimer);
      this.drawTimer = setTimeout(() => this.draw(), 30);
    },
    /** The page: the slide's title and its text (following: what the clicks so far show; paused: all of it).
        The nodes stay when the words are the same. */
    draw() {
      const index = this.shownIndex(), scene = scenes[index];
      if (!this.box || !scene) return;
      const live = this.onLive(index);
      let source = scene;
      if (!live) { source = scene.cloneNode(true); applyCueState(source, undefined, { live: false, effects: false }); }   // (another slide: its end state, all its clicks shown, no cue marks; applyCueState makes it)
      const reading = readingText.read(source, live);
      const page = this.box.querySelector('.rv-page');
      const changed = page.getAttribute('data-slide') !== scene.dataset.name;
      const title = reading.title || ui('reading.slide', { number: index + 1 });
      const more = live && !!scene.querySelector('[data-cue-hidden]');   // (click items not shown yet)
      page.setAttribute('data-slide', scene.dataset.name);
      page.setAttribute('lang', document.documentElement.lang || 'en');
      const html = '<figure class="rv-slide still-slide" aria-hidden="true"></figure><p class="rv-count">' + escapeHtml(ui('readview.slideOf', { place: slideCounterText(index) })) + '</p><h2 class="rv-title">' + escapeHtml(title) + '</h2>\n' +
        (reading.html.trim() ? reading.html : '<p class="rv-empty">' + escapeHtml(ui('readview.empty')) + '</p>') +
        (more ? '<p class="rv-more">' + escapeHtml(ui('readview.moreComes')) + '</p>' : '');
      page.classList.toggle('is-new-slide', changed);
      if (html !== this.pageHtml) { this.pageHtml = html; page.innerHTML = html; this.drawPicture(page.querySelector('.rv-slide'), index); }
      this.box.querySelector('.rv-progress i').style.width = (index + 1) / scenes.length * 100 + '%';   // (where the slide is in the talk)
      if (changed) page.scrollTop = this.box.scrollTop = 0;   // (on a phone the whole view scrolls)
      this.refreshMarks();
    },
    /** The slide's picture beside its words (a still copy, scaled into its box; the words stay the page's own). */
    drawPicture(figure, index) {
      const picture = document.createElement('div');
      picture.className = 'rv-slide-stage';
      picture.appendChild(makeStillCopy(index, this.onLive(index) ? state.step : undefined));   // (following a talk: as far as the talk is, not the final state)
      figure.appendChild(picture);
    },
    /** The bookmark button says whether the slide on the page is bookmarked. */
    refreshMarks() {
      if (!this.box) return;
      const marked = audienceNotebook.isMarked(this.spot());
      const button = this.box.querySelector('.rv-mark');
      button.setAttribute('aria-pressed', String(marked));
      button.textContent = ui(marked ? 'readview.bookmarked' : 'readview.bookmark');
    },
    /** The line under the bar: following, waiting, paused (and where the talk is), or no window behind this one. */
    updateStatus() {
      if (!this.box) return;
      const peer = !!peerWindow();
      if (peer) this.hadPeer = true;
      let text;
      if (!peer) text = ui(this.hadPeer ? 'readview.noPresenter' : 'readview.alone');
      else if (!this.following) text = ui('readview.paused', { live: state.currentIndex >= 0 ? slideCounterText(state.currentIndex) : '' });
      else text = ui(sync.snapshotApplied ? 'readview.following' : 'readview.waiting');
      const alone = !peer && !this.hadPeer;
      if (this.statusText !== text) { this.statusText = text; this.box.querySelector('.rv-state').textContent = text; }
      this.box.querySelector('.rv-pause').hidden = !this.following || alone;
      this.box.querySelector('.rv-live').hidden = this.following || alone;
      this.box.querySelector('.rv-previous').hidden = this.following && !alone;
      this.box.querySelector('.rv-next').hidden = this.following && !alone;
      const language = deckLanguages.code ? (deckLanguages.list().find(entry => entry.code === deckLanguages.code) || {}).name || deckLanguages.code : deckLanguages.originalName();
      const label = ui('readview.language', { name: language });
      const lang = this.box.querySelector('.rv-lang');
      if (lang.textContent !== label) lang.textContent = label;
    },
    /** Live captions (the presenter's microphone, or a narration): in big type at the foot of the window. */
    caption(text, hold) {
      if (!this.box) return;
      const bar = this.box.querySelector('.rv-captions');
      bar.textContent = String(text || '');
      bar.classList.toggle('is-shown', !!text);
      clearTimeout(this.captionTimer);
      if (text && !hold) this.captionTimer = setTimeout(() => bar.classList.remove('is-shown'), CONFIG.captions.hideAfterMs);
    },
    /** The window's own keys: P pause or back to live, ← → (paused) one slide, + − text size, T colours, N notes, R bookmark. True when the key was used. */
    onKey(event) {
      if (!this.box || event.ctrlKey || event.altKey || event.metaKey) return false;
      if (event.target && event.target.closest && event.target.closest('input, textarea, select, [contenteditable="true"], .notebook')) return false;
      const key = event.key;
      let used = true;
      if (key === 'p' || key === 'P') { if (!event.repeat) { if (this.following) this.pause(); else this.backToLive(); } }
      else if (key === 'ArrowRight' || key === 'PageDown') this.move(1);
      else if (key === 'ArrowLeft' || key === 'PageUp') this.move(-1);
      else if (key === '+' || key === '=') this.resize(1);
      else if (key === '-' || key === '_') this.resize(-1);
      else if (key === 't' || key === 'T') this.cycleTheme();
      else if (isKey(event, 'notebook')) { if (!event.repeat) audienceNotebook.open(true); }
      else if (isKey(event, 'bookmark')) { if (!event.repeat) audienceNotebook.toggleBookmark(); }
      else used = false;
      if (used) event.preventDefault();
      return used;
    },
  };

  /** The audience notebook (round 34A): bookmarks and private notes of a viewer, kept in this browser for this deck id. */
  const audienceNotebook = {
    KEY: DECK_ID + '-deck.notebook',
    dialog: null,
    spotOpen: null,      // the slide and click the window's note field belongs to
    saveTimer: 0,

    /** Only a viewer has it: a copy without the editor (not the window of a presenter), and the reading window. */
    available() { return sync.view === 'reading' || (!hasEditor() && !sync.isAudience && !presenter.panel); },
    /** True while the window is open. */
    isOpen() { return !!this.dialog && !this.dialog.hidden; },
    /** True when this browser keeps what is written (not blocked, not a private window that forgets it). */
    persists() {
      try { localStorage.setItem(this.KEY + '.test', '1'); localStorage.removeItem(this.KEY + '.test'); return true; } catch (e) { return false; }
    },
    /** The kept items, oldest slide first: [{ name, step, title, marked, note, at }]. */
    items() {
      if (this.persists()) storage.forget(this.KEY);   // (another window of this viewer may have written meanwhile)
      const data = storage.read(this.KEY);
      const list = data && Array.isArray(data.items) ? data.items : [];
      const place = item => { const at = scenes.findIndex(scene => scene.dataset.name === item.name); return at < 0 ? scenes.length : at; };
      return list.filter(item => item && typeof item.name === 'string' && item.name).map(item => ({
        name: item.name, step: Math.max(0, Math.round(Number(item.step) || 0)), title: String(item.title || item.name), marked: item.marked === true,
        note: typeof item.note === 'string' ? item.note : '', at: String(item.at || ''),
      })).sort((first, second) => place(first) - place(second) || first.step - second.step);
    },
    write(list) { storage.write(this.KEY, list.length ? { version: 1, items: list } : null); },
    find(list, spot) { return spot ? list.find(item => item.name === spot.name && item.step === spot.step) || null : null; },
    isMarked(spot) { const item = this.find(this.items(), spot); return !!item && item.marked; },
    /** The slide and click the viewer is on. */
    spot() {
      if (sync.view === 'reading') return readingView.spot();
      const scene = currentScene();
      return scene ? { name: scene.dataset.name, step: state.step } : null;
    },
    /** The title of a slide, in the language shown: its first heading, else its chapter title. */
    titleOf(name) {
      const scene = scenes.find(candidate => candidate.dataset.name === name);
      if (!scene) return name;
      const heading = Array.from(scene.querySelectorAll('h1, h2, h3')).find(element => !element.closest(readingText.SKIP) && readingText.text(element));
      return (heading ? readingText.text(heading, true) : '') || scene.getAttribute('data-title') || name;
    },
    /** "3. Key numbers" (with "click 2" after a click): how an item is named in the list and in the files. */
    label(item) {
      const at = scenes.findIndex(scene => scene.dataset.name === item.name);
      const title = at >= 0 ? this.titleOf(item.name) : item.title;
      return (at >= 0 ? (isBackupSlide(at) ? ui('counter.backup', { number: at - mainSlideCount + 1, total: scenes.length - mainSlideCount }).replace(/\s*\/.*$/, '') : String(at + 1)) + '. ' : '') + title + (item.step > 0 ? ' (' + ui('notebook.click', { number: item.step }) + ')' : '');
    },
    /** Keeps one item changed: marked and note (a spot with neither goes). */
    change(spot, values) {
      if (!spot) return;
      const list = this.items();
      let item = this.find(list, spot);
      if (!item) { item = { name: spot.name, step: spot.step, title: this.titleOf(spot.name), marked: false, note: '', at: '' }; list.push(item); }
      Object.assign(item, values, { title: this.titleOf(spot.name), at: new Date().toISOString() });
      this.write(list.filter(entry => entry.marked || entry.note.trim()));
      readingView.refreshMarks();
      if (this.isOpen()) this.render();
    },
    /** R: bookmarks the slide and click (again: takes the bookmark away). */
    toggleBookmark(spot) {
      spot = spot || this.spot();
      if (!spot) return;
      const marked = this.isMarked(spot);
      this.change(spot, { marked: !marked });
      const title = this.titleOf(spot.name);
      const message = ui(marked ? 'notebook.bookmarkRemoved' : 'notebook.bookmarkAdded', { title });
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
      modalWindow.show(this.dialog, this.dialog.querySelector(focusNote && this.spotOpen ? '.notebook-text' : '.notebook-card'));
    },
    close() {
      if (!this.isOpen()) return;
      this.flushNote();
      modalWindow.hide(this.dialog);
    },
    build() {
      const element = this.dialog = document.createElement('div');
      element.className = 'notebook';
      element.hidden = true;
      element.setAttribute('aria-labelledby', 'notebookTitle');
      modalWindow.wire(element, () => this.close());   // (the keys belong to the window while it is open: the slides stay where they are)
      element.innerHTML =
        '<div class="notebook-card" tabindex="-1">' +
          '<div class="notebook-bar"><h2 id="notebookTitle" data-ui="notebook.title"></h2><button type="button" class="notebook-close" data-ui="notebook.close"></button></div>' +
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
      element.querySelector('.notebook-text').addEventListener('input', () => { clearTimeout(this.saveTimer); this.saveTimer = setTimeout(() => this.flushNote(), 400); });
      element.querySelector('.notebook-mark').addEventListener('click', () => { this.flushNote(); this.toggleBookmark(this.spotOpen); });
      element.querySelector('.notebook-md').addEventListener('click', () => this.download('md'));
      element.querySelector('.notebook-html').addEventListener('click', () => this.download('html'));
    },
    /** Keeps the words typed in the note field now. */
    flushNote() {
      clearTimeout(this.saveTimer);
      if (!this.dialog || !this.spotOpen) return;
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
      element.querySelector('.notebook-warn').hidden = this.persists();
      const title = element.querySelector('.notebook-here-title');
      title.textContent = spot ? ui('notebook.thisSlide', { title: this.label({ name: spot.name, step: spot.step, title: this.titleOf(spot.name) }) }) : '';
      element.querySelector('.notebook-here').hidden = !spot;
      const field = element.querySelector('.notebook-text');
      if (document.activeElement !== field || field.getAttribute('data-spot') !== (spot ? spot.name + '|' + spot.step : '')) { field.value = here ? here.note : ''; field.setAttribute('data-spot', spot ? spot.name + '|' + spot.step : ''); }
      const mark = element.querySelector('.notebook-mark');
      mark.setAttribute('aria-pressed', String(!!here && here.marked));
      mark.textContent = ui(here && here.marked ? 'notebook.unbookmark' : 'notebook.bookmark');
      element.querySelector('.notebook-none').hidden = list.length > 0;
      element.querySelector('.notebook-md').disabled = element.querySelector('.notebook-html').disabled = !list.length;
      element.querySelector('.notebook-items').replaceChildren(...list.map(item => {
        const row = document.createElement('li');
        const head = document.createElement('div');
        head.className = 'notebook-item-title';
        head.textContent = (item.marked ? '★ ' : '') + this.label(item);
        row.appendChild(head);
        if (item.note.trim()) { const text = document.createElement('p'); text.className = 'notebook-item-note'; text.textContent = item.note; row.appendChild(text); }
        const buttons = document.createElement('div');
        buttons.className = 'notebook-actions';
        const make = (key, action, disabled) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = ui(key); button.setAttribute('aria-label', ui(key) + ': ' + this.label(item)); button.disabled = !!disabled; button.addEventListener('click', action); buttons.appendChild(button); return button; };
        make('notebook.go', () => this.jump(item), !scenes.some(scene => scene.dataset.name === item.name));
        make('notebook.edit', () => { this.flushNote(); this.spotOpen = { name: item.name, step: item.step }; this.render(); this.dialog.querySelector('.notebook-text').focus(); });
        make('notebook.remove', () => { if (this.spotOpen && this.spotOpen.name === item.name && this.spotOpen.step === item.step) clearTimeout(this.saveTimer); this.change({ name: item.name, step: item.step }, { marked: false, note: '' }); });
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
      if (index === state.currentIndex) { runSafely('slide components', () => slideComponents.leave(currentScene())); state.currentIndex = -1; }   // (the same slide: it comes on again at the click)
      goToSlide(index, false, item.step > 0 ? { step: item.step, media: null } : undefined);
    },

    /** The link to a slide of this file: the address without its search and #slide, then #slide-name. */
    link(item) { return location.href.split(/[?#]/)[0] + '#' + encodeURIComponent(item.name); },
    /** Words as plain Markdown text: the characters Markdown or HTML would act on get a backslash (a line that would start a list too). */
    mdText(text) {
      return String(text).replace(/[\\`*_\[\]<>#~|&!]/g, '\\$&').replace(/^(\s*)([-+])(\s)/, '$1\\$2$3').replace(/^(\s*\d+)([.)])(\s)/, '$1\\$2$3');
    },
    /** The notes as Markdown: the title, then each slide with its link and note. */
    markdown(list) {
      const date = new Date().toLocaleDateString(document.documentElement.lang || undefined);
      const lines = ['# ' + this.mdText(ui('notebook.docTitle', { title: DEFAULT_TITLE })), '', this.mdText(ui('notebook.docMade', { date, count: list.length })), ''];
      list.forEach(item => {
        lines.push('## ' + (item.marked ? '★ ' : '') + this.mdText(this.label(item).replace(/\s+/g, ' ')), '', '[' + this.mdText(ui('notebook.docLink')) + '](' + this.link(item).replace(/[()]/g, bracket => bracket === '(' ? '%28' : '%29') + ')', '');
        if (item.note.trim()) lines.push(...item.note.trim().split(/\r?\n/).map(line => '> ' + this.mdText(line)), '');
      });
      return lines.join('\n');
    },
    /** The notes as a small web page. */
    html(list) {
      const date = new Date().toLocaleDateString(document.documentElement.lang || undefined);
      const title = ui('notebook.docTitle', { title: DEFAULT_TITLE });
      const body = list.map(item => '<section>\n<h2>' + (item.marked ? '<span aria-label="' + escapeHtml(ui('notebook.docBookmark')) + '">★</span> ' : '') + escapeHtml(this.label(item)) + '</h2>\n<p><a href="' + escapeHtml(this.link(item)) + '">' + escapeHtml(ui('notebook.docLink')) + '</a></p>\n' +
        (item.note.trim() ? '<blockquote>' + item.note.trim().split(/\r?\n/).map(line => escapeHtml(line)).join('<br>\n') + '</blockquote>\n' : '') + '</section>').join('\n');
      return '<!doctype html>\n<html lang="' + escapeHtml(document.documentElement.lang || 'en') + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + escapeHtml(title) + '</title>\n' +
        '<style>body { margin: 0 auto; max-width: 44rem; padding: 2rem 1.25rem; font: 1.05rem/1.6 system-ui, sans-serif; color: #1c1c21; background: #fff; } h1 { font-size: 2.2rem; line-height: 1.15; letter-spacing: -.02em; } h2 { font-size: 1.25rem; margin: 0 0 .25rem; } section { margin: 1.25rem 0; padding: 1rem 1.25rem; border: 1px solid #d7d8de; border-radius: 14px; } blockquote { margin: .75rem 0 0; padding: .25rem 1rem; border-left: 4px solid #0b57d0; background: #f2f3f6; border-radius: 0 10px 10px 0; } a { color: #0b57d0; } @media print { section { break-inside: avoid; } }</style>\n</head>\n<body>\n' +
        '<h1>' + escapeHtml(title) + '</h1>\n<p>' + escapeHtml(ui('notebook.docMade', { date, count: list.length })) + '</p>\n' + body + '\n</body>\n</html>\n';
    },
    /** Downloads the notes as Markdown ('md') or a web page ('html'). */
    download(kind) {
      this.flushNote();
      const list = this.items();
      if (!list.length) { showToast(ui('notebook.exportNone')); return; }
      const slug = String(DEFAULT_TITLE).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'presentation';
      const fileName = slug + '-notes.' + kind;
      downloadFile(fileName, kind === 'md' ? this.markdown(list) : this.html(list), kind === 'md' ? 'text/markdown;charset=utf-8' : 'text/html;charset=utf-8');
      showToast(ui('notebook.exported', { file: fileName }));
    },
  };

