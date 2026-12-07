//@ Section 17: file helpers, UNDO tables, and the start of `editor`: model, open and close, undo and redo, drafts.
//@ uses: dataBlocks, readPackedJson, CONFIG, editorCanvas, editorDrafts, deck, showToast, draftKey, imageSwaps, editorCode, editorInk (from 01b-data-blocks, 01-config, 18-editor-canvas, 17-editor-storage, 02-state, 03c-interface, 15-images, 20e-editor-code, 17-editor-ink)
//@ where: editor-only
  /** The editor-only JSON blocks build.py packs (gzip in base64): unpacked when the editor opens. */
  const EDITOR_PACKED_BLOCKS = ['deckStarters', 'deckSampleWords', 'deckIconLibrary'];

  /** The editor's Rehearsals… (Slide menu): the Rehearsals view (section 10 rehearsals) in the editor's window, where
      "Use my average times as the plan" writes each slide's planned time (one undo step). */
  function openRehearsalsInEditor() {
    const dialog = editor.openDialog(ui('rehearse.title'), { done: true, icon: 'timer' });
    const grid = dialog.querySelector('.editor-template-grid');
    grid.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'rehearsal-view';
    grid.appendChild(box);
    rehearsals.renderView(box, true);
  }

  /** This file's place in its line of saves (Earlier versions): the stamp of the editor's save that wrote it, else its fingerprint. */
  function fileLineage() { return deck.getAttribute('data-saved-at') || 'print:' + fileFingerprint(); }
  /** A short fingerprint of this file as it was opened, so a draft is only offered for the same file version. */
  function fileFingerprint() {
    if (!fileFingerprint.value) fileFingerprint.value = textFingerprint(originalHtml(false));
    return fileFingerprint.value;
  }
  /** Start-up of a copy with the editor: some seconds after the first slide, in a free moment, the file is read for the editor
      (editor.prepare). Not in a window that cannot edit (audience or extra window, preview copy) and not while presenting. */
  function prepareEditorSoon() {
    if (sync.isAudience || sync.view || deck.hasAttribute('data-preview-copy')) return;
    setTimeout(() => whenIdle(() => { if (!peerWindow() && !boothMode.on && !narratedPlay.on) runSafely('editor: prepare', () => editor.prepare()); }), CONFIG.editor.prepareAfterMs);
  }
  /** A short fingerprint of a text: its length and an FNV-1a hash over every character (any change gives another value).
      The last text's fingerprint is kept: Save asks for the same megabytes more than once (the write, then the record of it). */
  function textFingerprint(text) {
    const last = textFingerprint.last;
    if (last && last.text === text) return last.print;
    let hash = 0x811c9dc5 | 0;
    for (let i = 0, length = text.length; i < length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);   // (int32 all the way: the same value as unsigned steps, faster)
    const print = text.length + ':' + (hash >>> 0).toString(36);
    textFingerprint.last = { text, print };
    return print;
  }

  /** New planned seconds that make the slides last `minutes`: [{ name, seconds, fixed }] -> { name: seconds }. A slide with a
      timer (fixed) and one without a time keep theirs; the others grow or shrink in proportion, in steps of 5 s, at least 5 s,
      so that the sum lands on the talk length (the steps rounded away go to the slides that lost the most). */
  function fitEstimates(slides, minutes) {
    const fixed = slides.filter(slide => slide.fixed).reduce((sum, slide) => sum + slide.seconds, 0);
    const free = slides.filter(slide => !slide.fixed && slide.seconds > 0), own = free.reduce((sum, slide) => sum + slide.seconds, 0);
    const room = Math.max(0, minutes * 60 - fixed), exact = free.map(slide => slide.seconds * room / own);
    const seconds = exact.map(value => Math.max(5, Math.floor(value / 5) * 5));
    let left = room - seconds.reduce((sum, value) => sum + value, 0);
    const order = exact.map((value, at) => at).sort((a, b) => (exact[b] - seconds[b]) - (exact[a] - seconds[a]));
    for (const at of order) { if (left < 5) break; seconds[at] += 5; left -= 5; }
    return Object.fromEntries(free.map((slide, at) => [slide.name, seconds[at]]));
  }
  /** The shortest talk fitEstimates can make, in seconds: { timers, shortest } (the timers, plus 5 s per other slide with a time). */
  function fitMinimum(slides) {
    const timers = slides.filter(slide => slide.fixed).reduce((sum, slide) => sum + slide.seconds, 0);
    return { timers, shortest: timers + 5 * slides.filter(slide => !slide.fixed && slide.seconds > 0).length };
  }

  /** A page's HTML without the white space before </body> (a parsed file has it; the page read at start-up does not yet). */
  function pageText(html) {
    return html.replace(/\s+(<\/body>\s*<\/html>\s*)$/, '$1');
  }

  /** The name of this HTML file, e.g. "my-talk.html". */
  function currentFileName() {
    const name = decodeURIComponent(location.pathname.split('/').pop() || '');
    return /\.html?$/i.test(name) ? name : CONFIG.copyFileName;
  }

  /** The talk's title for every saved output (PowerPoint, reading version, show pack, carousel, video), in the language the editor shows: outputTitle of the model's title and first heading. */
  function editorTitle() {
    if (!editor.model) return shownTitle();
    const code = editorLanguages.code(), title = editor.model.querySelector('title'), first = editor.modelScenes()[0], heading = first && first.querySelector('h1');
    const shown = element => { const translated = code && element && deckLanguages.translationOf(element, code), holder = document.createElement('template'); if (!translated) return element ? element.textContent : ''; holder.innerHTML = translated.replace(/<br\s*\/?>/gi, ' '); return holder.content.textContent; };
    return outputTitle(shown(title), heading ? heading.getAttribute('aria-label') || shown(heading) : '', ui('deck.untitled'));
  }

  /** The start of every exported file's name (a preview tab: the one it was given): this file's name, or (a default name such as Presentation.html) the talk's title, made safe and short by fileStem. */
  function exportStem() {
    if (deck.getAttribute('data-preview-copy')) return deck.getAttribute('data-preview-copy');   // (a preview tab: the stem of the file it came from)
    const own = currentFileName().replace(/\.html?$/i, '');
    const stem = /^(new-)?presentation(\s*\(\d+\))?$/i.test(own) ? fileStem(editorTitle()) || fileStem(own) : fileStem(own, 60);
    return stem || 'presentation';
  }

  /** A menu or pop-up list placed on the screen: when it would reach below the window it moves up, and when it is
      taller than the window it gets the window's height and scrolls (the mouse wheel, or the arrow keys), so every
      item can be reached. Called by every menu after it is placed (menu bar, right-click, + Insert, History, easing).
      anchored: a menu that hangs from a button (menu bar, + Insert, History) keeps its place under it and only gets
      shorter, so it never covers the bar it belongs to. */
  function fitMenuOnScreen(menu, anchored) {
    if (!menu || menu.hidden) return;
    menu.style.maxHeight = '';
    if (anchored) {
      const below = window.innerHeight - Math.max(0, menu.getBoundingClientRect().top) - 8;
      if (menu.getBoundingClientRect().height > below) { menu.style.boxSizing = 'border-box'; menu.style.maxHeight = Math.max(120, below) + 'px'; }
      return;
    }
    const room = window.innerHeight - 16;
    if (menu.getBoundingClientRect().height > room) { menu.style.boxSizing = 'border-box'; menu.style.maxHeight = room + 'px'; }   // (its padding and edge counted in)
    const box = menu.getBoundingClientRect();
    if (box.bottom > window.innerHeight - 8) menu.style.top = Math.max(8, window.innerHeight - 8 - box.height) + 'px';
    if (box.top < 8) menu.style.top = '8px';
  }
  /** Puts a menu at the screen point (x, y), kept 8 px inside the window, then fits it on the screen (fitMenuOnScreen). */
  function placeMenuAt(menu, x, y) {
    const width = menu.offsetWidth, height = menu.offsetHeight;
    menu.style.left = Math.min(x, window.innerWidth - width - 8) + 'px';
    menu.style.top = Math.max(8, Math.min(y, window.innerHeight - height - 8)) + 'px';
    fitMenuOnScreen(menu);   // (taller than the window: it scrolls)
  }
  /** A text with a count: the `one` key's text ("1 slide") when the count is 1, else the `many` key's, both with {count} and any other values. */
  function countText(count, one, many, values) { return ui(count === 1 ? one : many, Object.assign({ count }, values)); }
  /** All slides › Fonts: the choices for every title (data-font-headings) and all running text (data-font-text) on the
      deck; css/05 gives the slides that font ('' = as the theme has it). */
  const TRANSITION_KINDS = ['', 'morph', 'fade', 'zoom', 'rise', 'blur', 'flip', 'push', 'cover', 'uncover', 'wipe', 'circle', 'split', 'cube', 'none'];   // the slide transitions (Slide tab)
  const DECK_FONTS = [['', 'editor.fontAsDesigned'], ['display', 'editor.fontDisplay'], ['body', 'editor.fontBody'], ['mono', 'editor.fontMono'], ['serif', 'editor.fontSerif'], ['system', 'editor.fontSystem']];

  /** A slide name from words: the letters and digits of any alphabet in small letters, accents dropped ("Überblick" gives
      "uberblick"), one dash between words; '' when nothing is left. */
  function slugOf(text) {
    return String(text || '').normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  }

  /** A slide name that is not used yet, from `base` ("results", "results-2", ...). */
  function freeSlideName(base, model) {
    let clean = slugOf(String(base || '').replace(/^template-/, '')) || 'slide';
    const used = new Set(Array.from(model.querySelectorAll('#stage section.scene')).map(scene => scene.getAttribute('data-name')));
    if (used.has(clean.replace(/-\d+$/, ''))) clean = clean.replace(/-\d+$/, '');   // (a copy of title-bullets-2 is title-bullets-3, not title-bullets-2-2)
    let name = clean;
    for (let n = 2; used.has(name); n++) name = clean + '-' + n;
    return name;
  }

  /** "1:30" for the time fields. */
  function secondsToField(seconds) { return formatMinutesSeconds(Math.max(0, Number(seconds) || 0)); }

  /** What an undo step takes back besides the slides: the attributes of #deck (talk versions, languages, recordings kept in the file, speakers' roles, footer, guides, fonts, text size, talk length …) ... */
  const UNDO_DECK_ATTRIBUTES = ['style', 'data-routes', 'data-languages', 'data-rehearsal-audio', 'data-transcripts', 'data-speaker-roles', 'data-footer', 'data-footer-text', 'data-editor-guides', 'data-progress-line', 'data-loop', 'data-font-headings', 'data-font-text', 'data-text-scale', 'data-talk-minutes', 'data-optional-chapters', 'data-decimal'];
  /** ... and the data blocks: [id, the text of a block that did not exist then, how its text goes back]. */
  const UNDO_BLOCKS = [
    ['deckAnimations', '', text => { editor.model.getElementById('deckAnimations').textContent = text; }],
    ['deckTextStyles', '\n{}\n', text => editor.saveTextStyles(parseJsonOr(text, {}))],
    ['deckTables', '\n{}\n', text => writeDataBlock('deckTables', text)],
    ['deckBlocks', '\n{}\n', text => writeDataBlock('deckBlocks', text)],
    ['deckCustomCss', '', text => editorCode.saveDeckCss(text)],
    ['deckCustomJs', '', text => editorCode.saveDeckJs(text)],
    ['deckAssets', '', text => { editor.model.getElementById('deckAssets').textContent = text; }],
  ];
  /** The part of a list that changed from `before` to `after` (two lists of texts): { start, endBefore, endAfter }, the same items before
      `start` and from `endBefore` / `endAfter` to the end (Undo replaces only the slides between them). */
  function changedRange(before, after) {
    let start = 0, endBefore = before.length, endAfter = after.length;
    while (start < endBefore && start < endAfter && before[start] === after[start]) start++;
    while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) { endBefore--; endAfter--; }
    return { start, endBefore, endAfter };
  }

  const editor = {
    element: null,
    model: null,              // the document being edited
    selected: null,           // the model <section> on the canvas
    dirty: false,             // changes that are not in the file yet
    history: [],              // snapshots for undo
    future: [],               // snapshots for redo
    htmlCache: new WeakMap(), // node -> its HTML, so a snapshot only serialises what changed
    changedNodes: Object.assign(new WeakSet(), { add(node) { WeakSet.prototype.add.call(this, node); editor.slideChanged.set(node, ++editor.slideStamp); } }),   // (a slide also remembers when it last changed: slideChanged)
    slideChanged: new WeakMap(),
    slideStamp: 0,
    draftTimer: null,
    draftWrites: 0,           // draft writes still running (see flushDraft)
    fileHandle: null,         // the file Save writes into (Chrome / Edge)
    panelTab: 'slide',
    redrawParts: new Set(),   // the panel and/or slide list to draw soon (redrawSoon)

    /** True while the editor is shown. */
    isOpen() { return !!this.element && !this.element.hidden; },
    /** The stage of the model (the file being edited). */
    modelStage() { return this.model.getElementById('stage'); },
    /** The slides of the model, in order. */
    modelScenes() { return Array.from(this.modelStage().querySelectorAll(':scope > section.scene')); },
    /** The layouts of + Slide (the SLIDE TEMPLATES block of the model). */
    templateScenes() {
      const block = this.model.getElementById('slideTemplates');
      return block ? Array.from(block.content.querySelectorAll('section.scene')) : [];
    },
    /** How many layouts + Slide offers: its "All" count (the layouts and the blank slide), also said by the welcome tips and the tour. */
    layoutCount() { return this.templateScenes().length + 1; },
    /** The pictures and videos of the model (the ASSETS block). */
    modelAssets() { return readAssetsOf(this.model); },
    /** The animations of the model (the ANIMATIONS block): { name: definition }. */
    animations() {
      const block = this.model.getElementById('deckAnimations');
      const data = parseJsonOr(block && block.textContent, {});
      return data && typeof data === 'object' ? data : {};
    },
    /** Your own text styles (the TEXT STYLES block): { key: { name, values } }. */
    textStyles() {
      const block = this.model.getElementById('deckTextStyles');
      const data = parseJsonOr(block && block.textContent, {});
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    },
    /** Writes your own text styles into the TEXT STYLES block (made after the ANIMATIONS block in an older file). */
    saveTextStyles(styles) {
      let block = this.model.getElementById('deckTextStyles');
      const animations = this.model.getElementById('deckAnimations');
      if (!block && animations) {   // a file from before v55: the block goes right after the ANIMATIONS block
        block = this.model.createElement('script');
        block.setAttribute('type', 'application/json');
        block.id = 'deckTextStyles';
        animations.after(this.model.createTextNode('\n'), block);
      }
      if (block) block.textContent = '\n' + JSON.stringify(styles, null, 2) + '\n';
    },
    /** Writes the animations into the ANIMATIONS block. */
    saveAnimations(definitions) {
      let block = this.model.getElementById('deckAnimations');
      if (!block) return;
      block.textContent = '\n' + JSON.stringify(definitions, null, 2) + '\n';
    },

    /* ---- Opening and closing ---- */
    async open(sceneName) {
      if (sync.isAudience) return;
      if (deck.hasAttribute('data-preview-copy')) { showToast(ui('editor.previewCopy')); return; }   // "Play from here" tab
      const audience = !boothMode.on && !narratedPlay.on && peerWindow();   // (an audience window left open after the presenter view closed: one press closes it and opens the editor)
      if (audience) { showToast(ui('editor.notWhilePresenting'), null, { label: ui('editor.closeAudienceWindow'), run: () => { try { audience.close(); } catch (error) { /* gone already */ } setTimeout(() => { if (!peerWindow()) this.open(sceneName); }, 150); } }); return; }
      if (peerWindow() || boothMode.on || narratedPlay.on) { showToast(ui('editor.notWhilePresenting')); return; }
      if (window.top !== window) showToast(ui('editor.embeddedNote'));
      closePresenterView();
      settingsPanel.close();
      if (!this.isOpen()) this.titleBefore = document.title;
      if (!this.isOpen()) this.returnFocus = focusReturn.take(this.element);   // (Close gives the keyboard back to it)
      boothMode.stop();
      if (!this.model || this.modelLoading) await (this.modelLoading || (this.modelLoading = this.loadModel().finally(() => { this.modelLoading = null; })));   // (a second E press waits for the same question)
      dataBlocks.remember(this.model);   // (the data blocks that cannot be read as opened: every save writes their text back, also after a change made to one)
      await Promise.all([...EDITOR_PACKED_BLOCKS.map(id => readPackedJson(id, this.model)), readPackedJson('deckIconLibrary')]);   // the packed data blocks, unpacked once (read at once from then on: packedJsonNow)
      this.takeBrowserSettings();
      // the file as it was opened (with this browser's settings written in): a draft is only kept when the work differs from it
      if (this.cleanHtml === undefined && !this.dirty) this.cleanHtml = this.serialize();
      if (this.cleanHtml !== undefined) editorVersions.keepWhenOpened(this.cleanHtml);   // Earlier versions: "When you opened it"
      if (!this.element) this.build();
      this.element.hidden = false;
      deck.classList.add('is-editing');
      runSafely('dock layout', () => editorCommands.applyLayout());   // (the window may have another size than when it closed: docks and the message centre follow)
      stage.inert = true;   // (the slides behind the editor leave the accessibility tree: the editor's own slide is its one main part)
      runSafely('form view', () => editorForm.onOpen());   // a phone opens in the form view (section 20g)
      const wanted = this.modelScenes().find(scene => scene.getAttribute('data-name') === (sceneName || (currentScene() && currentScene().dataset.name)));
      this.select(wanted || this.modelScenes()[0], true);   // (drawn once below, after the code tab has the file's CSS)
      editorCode.onOpen();   // the page shows the file's own CSS as the editor has it (section 20e)
      this.renderAll();
      runSafely('welcome', () => editorWelcome.onOpen());   // the first time in this browser: the start screen and coach marks (section 20e)
      editorHelp.onOpen();   // What's new, once after an update (section 20e)
    },
    /** Closes the editor: dialogs, menus and tours end, the presentation shows the slide that was being edited. */
    close() {
      if (!this.element) return;
      editorTour.end();
      editorWelcome.onClose();
      this.escapeAt = 0;
      this.closeDialog();
      if (editorCommands.spell) editorCommands.stopSpelling();
      editorCommands.closeMenu();
      editorMotion.setDrawing(false);
      editorCode.onClose();
      editorCanvas.finishTyping();
      runSafely('outline view', () => editorOutline.commit());   // (words typed in the Outline view in its pause are written first: the slides and the draft have them)
      this.flushDraft();
      const editedName = this.selected && this.selected.getAttribute('data-name');
      this.element.hidden = true;
      deck.classList.remove('is-editing');
      stage.inert = false;
      const at = editedName ? scenes.findIndex(scene => scene.getAttribute('data-name') === editedName) : -1;
      if (at >= 0 && at !== state.currentIndex) goToSlide(at);   // (the talk opens on the slide you were editing)
      focusReturn.restore(this.returnFocus);   // the control that opened the editor, or the slides
      this.returnFocus = null;
      if (this.titleBefore) document.title = this.titleBefore;   // the presentation's own title again
      if (this.dirty) showToast(ui(this.draftFailed ? 'editor.draftFailed' : 'editor.closedWithDraft'));
    },
    /** The file as it was opened, or a draft kept from before (only a draft of this same file version). One question about
        the newest draft (older ones, of another tab or an earlier visit, are only counted): continue with it, keep it
        for later, or discard them all. Drafts kept for later go when this page writes a newer one (flushDraft). */
    async loadModel() {
      this.model = this.preparedModel || new DOMParser().parseFromString(originalHtml(), 'text/html');
      this.preparedModel = null;
      // (a draft of another version of the file is not offered: it stays under its own key for that version)
      const drafts = await readDrafts();
      this.draftsOff = !!editorStorage.stalledAt;   // (the browser's storage did not answer: no drafts to offer, none kept; the status line says so)
      if (!drafts.length) return;
      const { key, draft } = drafts[0];
      const at = new Date(draft.at), today = at.toDateString() === new Date().toDateString();
      const choice = await askAboutDraft(today ? formatClockTime(at) : at.toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), drafts.length - 1);   // (not from today: the day too)
      if (choice === 'discard') { for (const old of drafts) await editorDrafts.remove(old.key); return; }
      if (choice !== 'restore') return;   // "Not now": every draft stays for the next time (only age removes them: pruneDrafts)
      const model = new DOMParser().parseFromString(await draftText(draft), 'text/html');
      if (!['deck', 'stage', 'deckAssets'].every(id => model.getElementById(id))) {   // a cut-off or damaged draft: said so, removed, the file opens
        showToast(ui('editor.draftUnreadable'));
        await editorDrafts.remove(key);
        return;
      }
      this.model = model;
      this.dirty = true;
      // the file as it was opened when the draft was made (its fingerprint): work brought back to it is no change
      if (typeof draft.clean === 'string') this.cleanPrint = draft.clean;
      // this draft is this page's own now (under its key: it goes when the work is back to the file or saved)
      if (key !== draftKey() && await editorDrafts.set(draftKey(), Object.assign({}, draft, { rev: 0 })) !== undefined) await editorDrafts.remove(key);
      this.wroteDraft = true;
      livePages.start();
      this.declinedDrafts = drafts.slice(1).map(old => ({ key: old.key, at: old.draft.at }));   // (older than the draft taken: they go with the next draft this page writes, unless their tab wrote again)
    },
    /** The file read for the editor ahead, in a free moment after start-up (prepareEditorSoon): E then opens without that wait. */
    prepare() {
      if (this.model || this.preparedModel || this.modelLoading || deck.classList.contains('is-editing')) return;
      this.preparedModel = new DOMParser().parseFromString(originalHtml(), 'text/html');
      [...EDITOR_PACKED_BLOCKS, 'deckIconLibrary'].forEach(id => readPackedJson(id));   // (unpacked once, in the background: the editor finds them ready)
    },
    /** Times, texts and images changed in this browser (Settings, Texts drawer, image swap) go into the
        model; a slide or text changed in the editor since is left alone (applySlideSettingsTo checks that). */
    takeBrowserSettings() {
      runSafely('editor: browser settings', () => {
        const applied = this.applied || (this.applied = { estimates: {}, texts: {}, swaps: {} });
        // each change is taken once: a later edit in the editor is never overwritten by an older browser value
        const times = storage.read(CONFIG.storageKeys.estimates) || {};
        Object.keys(times).forEach(name => {
          if (applied.estimates[name] === times[name]) return;
          applied.estimates[name] = times[name];
          const scene = this.modelScenes().find(candidate => candidate.getAttribute('data-name') === name);
          if (scene && Number.isFinite(times[name])) scene.setAttribute('data-estimate', times[name]);
        });
        const talk = storage.read(CONFIG.storageKeys.talkMinutes);   // (the talk length of Settings › Time)
        if (Number.isFinite(talk) && applied.talk !== talk) { applied.talk = talk; this.setTalkAttribute(talk); }
        const texts = slideTexts.saved();
        const newTexts = Object.keys(texts).filter(key => applied.texts[key] !== JSON.stringify(texts[key]));
        if (newTexts.length) slideTexts.writeInto(this.model, newTexts);
        newTexts.forEach(key => { applied.texts[key] = JSON.stringify(texts[key]); });
        const newSwaps = Array.from(imageSwaps.swapped.keys()).filter(key => applied.swaps[key] !== imageSwaps.swapped.get(key).dataUrl.length + '|' + imageSwaps.swapped.get(key).fileName);
        if (newSwaps.length) imageSwaps.writeInto(this.model, newSwaps);
        newSwaps.forEach(key => { applied.swaps[key] = imageSwaps.swapped.get(key).dataUrl.length + '|' + imageSwaps.swapped.get(key).fileName; });
      });
      this.htmlCache = new WeakMap();   // the logo and slides may have changed: the next snapshot reads them again
    },
    /** Times set in Settings into the slides ({ name: seconds }): ONE undo step (none when nothing changes). */
    writeEstimates(secondsByName, label) {
      const applied = this.applied || (this.applied = { estimates: {}, texts: {}, swaps: {} });
      Object.assign(applied.estimates, secondsByName);   // (takeBrowserSettings takes them only once)
      const changing = this.modelScenes().filter(scene => hasOwn(secondsByName, scene.getAttribute('data-name')) && scene.getAttribute('data-estimate') !== String(secondsByName[scene.getAttribute('data-name')]));
      if (changing.length) this.settingsEdit(label || ui('editor.historyTimes'), () => changing.forEach(scene => {
        scene.setAttribute('data-estimate', String(secondsByName[scene.getAttribute('data-name')]));
        this.changedNodes.add(scene);
      }));
    },
    /** The slides that are presented (no backup or skipped slides). */
    presentedScenes(scenes = this.modelScenes()) { return scenes.filter(scene => !scene.hasAttribute('data-skip') && !scene.hasAttribute('data-backup')); },
    /** New planned times ({ name: seconds }) that make the presented `scenes` last `minutes` (timers keep their length). */
    fittedTimes(scenes, minutes) { return fitEstimates(this.fitSlides(scenes), minutes); },
    /** The presented slides as fitEstimates takes them: [{ name, seconds, fixed }] (a slide with a timer is fixed). */
    fitSlides(scenes) { return this.presentedScenes(scenes).map(scene => ({ name: scene.getAttribute('data-name'), seconds: plannedSeconds(scene), fixed: timerSecondsOf(scene) > 0 })); },
    /** Check my slides' Fit to N min: the planned times scaled to the talk length, ONE undo step; the times set in this browser give way.
        When the timers leave too little room, the times get as short as they can and a toast says how long the talk still is. */
    fitTimesTo(minutes) {
      const times = this.fittedTimes(this.modelScenes(), minutes), least = fitMinimum(this.fitSlides(this.modelScenes()));
      if (least.shortest > minutes * 60) showToast(ui('editor.checkTimeTooShort', { timers: formatMinutesSeconds(least.timers), shortest: formatMinutesSeconds(least.shortest) }));
      this.writeEstimates(times, ui('editor.checkFitTime', { minutes }));
      this.forgetBrowserTimes(Object.keys(times));
    },
    /** The times Settings kept in this browser for these slides are dropped: the file's time wins from now on. */
    forgetBrowserTimes(names) {
      const times = storage.read(CONFIG.storageKeys.estimates) || {};
      if (!names.some(name => hasOwn(times, name))) return;
      names.forEach(name => { delete times[name]; });
      storage.write(CONFIG.storageKeys.estimates, Object.keys(times).length ? times : null);
    },
    /** The talk length set in Settings into the file (data-talk-minutes): ONE undo step. */
    writeTalkMinutes(minutes) {
      (this.applied || (this.applied = { estimates: {}, texts: {}, swaps: {} })).talk = minutes;
      this.settingsEdit(ui('editor.historyTalkLength'), () => this.setTalkAttribute(minutes));
    },
    /** Writes the planned length of the talk on the deck of `doc` (the model; no minutes: removes it). */
    setTalkAttribute(minutes, doc = this.model) {
      const deckElement = doc.getElementById('deck');
      if (minutes) deckElement.setAttribute('data-talk-minutes', String(minutes)); else deckElement.removeAttribute('data-talk-minutes');
    },
    /** A change made in Settings as ONE undo step named `label`; an open theme step (openThemeStep) takes it into its "before", so undoing the colours keeps it. */
    settingsEdit(label, change) {
      this.nextLabel = label;
      try {
        this.edit(change);
      } finally {
        this.nextLabel = null;
      }
      if (this.themeStep) this.themeStep = Object.assign(this.snapshot(), { themeState: this.themeStep.themeState });
    },

    /* ---- Changes, undo and redo ---- */
    htmlOf(node) {
      if (node.nodeType === Node.COMMENT_NODE) return '<!--' + node.data + '-->';
      if (node.nodeType !== Node.ELEMENT_NODE) return node.textContent;
      if (!this.changedNodes.has(node) && this.htmlCache.has(node)) return this.htmlCache.get(node);
      const html = node.outerHTML;
      this.htmlCache.set(node, html);
      this.changedNodes.delete(node);
      return html;
    },
    /** The state Undo goes back to: the slides, title, deck attributes, data blocks and the selected slide. */
    snapshot() {
      const deckElement = this.model.getElementById('deck');
      return {
        children: Array.from(this.modelStage().childNodes).map(node => this.htmlOf(node)),
        title: this.model.title,
        titleTranslations: (this.model.querySelector('title') || this.model.createElement('title')).getAttributeNames().map(name => [name, this.model.querySelector('title').getAttribute(name)]),   // (data-tr-<code> of the deck's title)
        lang: this.model.documentElement.getAttribute('lang'),   // the language of the slides
        deckAttributes: UNDO_DECK_ATTRIBUTES.map(name => deckElement.getAttribute(name)),
        blocks: UNDO_BLOCKS.map(([id]) => this.model.getElementById(id) ? this.model.getElementById(id).textContent : null),
        selectedName: this.selected ? this.selected.getAttribute('data-name') : null,
        selectedPath: editorCanvas.selectedPath ? editorCanvas.selectedPath.slice() : null,   // the element selected at that moment
        groupPaths: editorTools.group.filter(item => editorCanvas.scene && editorCanvas.scene.contains(item)).map(item => editorCanvas.pathOf(item)),   // the others of a Shift+click selection
        // the theme of this browser (theme gallery): taken back by Undo only for a step that changed it (themeChange)
        themeState: JSON.stringify([storage.read(CONFIG.storageKeys.theme), storage.read(CONFIG.storageKeys.colors)]),
      };
    },
    /** Makes the stage's children the snapshot's `children` (HTML texts) by replacing only the run that differs: the slides that did not change
        stay the same elements, so their slide-list pictures and kept HTML stay too (Undo on a big file redraws one slide, not all). */
    restoreStage(children) {
      const stage = this.modelStage(), nodes = Array.from(stage.childNodes);
      const now = nodes.map(node => node.nodeType === Node.ELEMENT_NODE ? node.outerHTML : this.htmlOf(node));   // (read as they are, never from the cache: a change that was not marked is taken back too)
      const { start, endBefore, endAfter } = changedRange(now, children);
      nodes.forEach((node, at) => { if (node.nodeType === Node.ELEMENT_NODE && (at < start || at >= endBefore)) this.htmlCache.set(node, now[at]); });
      nodes.slice(start, endBefore).forEach(node => node.remove());
      if (endAfter > start) {
        const range = this.model.createRange();
        range.selectNodeContents(stage);
        stage.insertBefore(range.createContextualFragment(children.slice(start, endAfter).join('')), nodes[endBefore] || null);
      }
    },
    /** Puts a snapshot back: slides, title, deck attributes, data blocks, theme; then draws everything again. */
    restore(snapshot) {
      this.restoreStage(snapshot.children);
      this.model.title = snapshot.title;
      const title = this.model.querySelector('title');   // (made by the line above when the file had none)
      title.getAttributeNames().forEach(name => title.removeAttribute(name));
      snapshot.titleTranslations.forEach(([name, value]) => title.setAttribute(name, value));
      if (snapshot.lang) this.model.documentElement.setAttribute('lang', snapshot.lang); else if (snapshot.lang === null) this.model.documentElement.removeAttribute('lang');
      const deckElement = this.model.getElementById('deck');
      UNDO_DECK_ATTRIBUTES.forEach((name, at) => { if (snapshot.deckAttributes[at] === null) deckElement.removeAttribute(name); else deckElement.setAttribute(name, snapshot.deckAttributes[at]); });
      if (snapshot.themeChange && snapshot.themeState) {   // a theme picked in the gallery: the one before (or after) again
        const [theme, colors] = JSON.parse(snapshot.themeState);
        storage.write(CONFIG.storageKeys.theme, theme);
        storage.write(CONFIG.storageKeys.colors, colors);
        colorSettings.apply();
      }
      UNDO_BLOCKS.forEach(([id, empty, put], at) => {   // (a block made after that step goes back to empty)
        if (snapshot.blocks[at] !== null) put(snapshot.blocks[at]); else if (this.model.getElementById(id)) put(empty);
      });
      editorCode.afterRestore();
      editorInk.afterRestore(snapshot);   // (Undo or Redo of Keep drawings: the talk's lines back, or gone again)
      runSafely('narration', () => { if (editorNarration.box && editorNarration.box.isConnected) editorNarration.draw(); });   // (an open Narration window shows the take undo brought back)
      const scenesNow = this.modelScenes();
      const keepPath = this.selected && this.selected.getAttribute('data-name') === snapshot.selectedName ? (snapshot.selectedPath !== undefined ? snapshot.selectedPath : editorCanvas.selectedPath) : null;
      const tabBefore = this.panelTab;
      this.select(scenesNow.find(scene => scene.getAttribute('data-name') === snapshot.selectedName) || scenesNow[0], true);   // (drawn once at the end of restore, with the element and tab it keeps)
      // undo keeps the element you were working on, and the Animations, Layers, Code or All slides tab when it was open
      // (e.g. after dragging a timeline bar, or changing the talk length in Check my slides)
      if (keepPath) { editorCanvas.selectedPath = keepPath; this.panelTab = 'element'; editorCanvas.groupPathsToRestore = snapshot.groupPaths; }
      else if (snapshot.selectedPath === null) editorCanvas.selectedPath = null;   // (nothing was selected then: after undoing an insert, nothing is)
      if (['animations', 'layers', 'code', 'deck', 'comments'].includes(tabBefore)) this.panelTab = tabBefore;
      this.changed();
      this.renderAll(undefined, true);   // (the slide at once; the list and the panel just after it shows)
    },
    /** Remembers the state before a change (for undo). */
    record() {
      if (this.oneStep) { if (this.oneStep.recorded) return; this.oneStep.recorded = true; }   // (asOneStep: only the first change records)
      const snapshot = this.snapshot();
      snapshot.label = this.nextLabel || ui('editor.historyChange');   // what this undo step takes back (the History list, section 20)
      snapshot.themeChange = !!this.nextThemeChange;
      snapshot.where = this.selected ? ui('editor.historySlide', { number: this.modelScenes().indexOf(this.selected) + 1 }) : '';   // (on which slide)
      snapshot.time = Date.now();
      editorWelcome.endCoach();   // (the first real edit ends the coach marks: they pointed at an empty start)
      this.pushStep(snapshot);
    },
    /** The last undo step names `scene`'s place (a step that added the slide: its number, not the one of the slide before it). */
    stepAt(scene) {
      const step = this.history[this.history.length - 1], index = scene ? this.modelScenes().indexOf(scene) : -1;
      if (step && index >= 0) step.where = ui('editor.historySlide', { number: index + 1 });
    },
    /** A new undo step: the oldest goes past the limit, the redo list is cleared, an open History list (its numbers old now) closes. */
    pushStep(step) {
      if (editorLayers.historyList && editorLayers.historyList.classList.contains('editor-history')) editorLayers.closeHistory();   // (other lists stay)
      this.history.push(step);
      if (this.history.length > CONFIG.editor.undoSteps) this.history.shift();
      this.future = [];
      if (this.toastUntilChange) { if (this.toastUntilChange.isConnected) fadeOut(this.toastUntilChange); this.toastUntilChange = null; }   // (a message whose button belonged to the step before: Start fresh's Undo)
    },
    /** Runs `work` as ONE undo step named `label`, however many changes it makes (Check my slides: one Fix for a slide). */
    asOneStep(label, work) {
      this.oneStep = { recorded: false };
      try {
        work();
      } finally {
        const recorded = this.oneStep.recorded;
        this.oneStep = null;
        if (recorded && this.history.length) this.history[this.history.length - 1].label = label;
      }
    },
    /** Undo: the last step taken back (and kept for Redo), and said in a message. */
    undo() {
      editorOutline.commit();   // (words typed in the Outline view are a step first: Undo takes them back)
      if (!this.history.length) return;
      editorCanvas.freshPoint = null;   // (Ctrl+Z in a new empty point: Undo takes it away, no Delete step first)
      editorCanvas.finishTyping();
      editorLayers.closeHistory();
      const step = this.history.pop();
      editorCanvas.lastDuplicate = null;   // (smart duplicate: the next Ctrl+D starts fresh)
      const now = Object.assign(this.snapshot(), { label: step.label, time: step.time, where: step.where, themeChange: step.themeChange, inkAgain: step.inkTaken });   // (inkTaken: the talk's lines Keep drawings took, js 17-editor-ink)
      this.future.push(now);
      this.restore(step);
      showToast(ui('editor.undid', { what: (step.label || ui('editor.historyChange')) + (step.where ? ' (' + step.where + ')' : '') }), 'undo');   // (what went back, and where)
    },
    /** Redo: the last undone step done again, and said in a message. */
    redo() {
      editorOutline.commit();
      if (!this.future.length) return;
      editorLayers.closeHistory();
      const step = this.future.pop();
      editorCanvas.lastDuplicate = null;
      this.history.push(Object.assign(this.snapshot(), { label: step.label, time: step.time, where: step.where, themeChange: step.themeChange, inkTaken: step.inkAgain }));
      this.restore(step);
      showToast(ui('editor.redid', { what: (step.label || ui('editor.historyChange')) + (step.where ? ' (' + step.where + ')' : '') }), 'redo');
    },
    /** A change: undo step first, then the change, then the screen and the draft. */
    edit(change, options) {
      this.record();
      change();
      this.changed(options && options.node);
      if (!options || options.render !== false) this.renderAll();
    },
    /** A slide got another name: everything that points to it (slideRefs) follows. */
    renameLinks(oldName, name) {
      if (!oldName || oldName === name) return;
      remapSlideRefs([this.model.documentElement], target => target === oldName ? name : target).forEach(ref => this.changedNodes.add(ref.node.closest('section.scene') || ref.node));
      editorRoutes.renameSlide(oldName, name);   // and the talk versions
    },
    /** Marks a node (and its slide) as changed, keeps a draft, shows "not saved". */
    changed(node) {
      if (node) {
        this.changedNodes.add(node);
        const scene = node.closest && node.closest('section.scene');
        if (scene) this.changedNodes.add(scene);
      }
      this.dirty = true;
      this.revision = (this.revision || 0) + 1;   // (which work a draft holds: a save clears only the drafts it covers)
      if (!this.draftPending) this.draftSince = Date.now();
      this.draftPending = true;   // (written after the short wait, or at once when the page is hidden or left)
      this.renderStatus();
      clearTimeout(this.draftTimer);
      // (the wait restarts with every change, but a draft is written at the latest draftForceMs after the first change it holds)
      const wait = Math.min(CONFIG.editor.draftMaxMs, Math.max(CONFIG.editor.draftAfterMs, 4 * (this.draftCostMs || 0)));
      this.draftTimer = setTimeout(() => this.flushDraftWhenIdle(), Math.max(0, Math.min(wait, this.draftSince + CONFIG.editor.draftForceMs - Date.now())));
    },
    /** The draft is written in a free moment of the page (typing, dragging and the redraw come first); a hidden or closing page writes it at once (flushDraft). */
    flushDraftWhenIdle() {
      if (typeof requestIdleCallback !== 'function') { this.flushDraft(); return; }
      cancelIdleCallback(this.draftIdle);
      this.draftIdle = requestIdleCallback(() => {
        this.draftIdle = 0;
        if (this.element && this.element.matches('.is-moving, .is-dragging-handle')) { this.draftTimer = setTimeout(() => this.flushDraftWhenIdle(), CONFIG.editor.draftAfterMs); return; }   // (a drag: the draft waits until it ends)
        this.flushDraft();
      }, { timeout: CONFIG.editor.draftIdleMs });
    },

    /** Writes the draft now (instead of after the short wait). */
    flushDraft() {
      if (!this.dirty || !this.model) return Promise.resolve();
      clearTimeout(this.draftTimer);
      if (this.draftIdle) { cancelIdleCallback(this.draftIdle); this.draftIdle = 0; }
      this.draftPending = false;
      const started = performance.now();
      const html = this.serialize();
      // the file as it was opened: kept whole, or (after a restored draft) only its fingerprint
      if (this.cleanHtml !== undefined && !this.cleanPrint) this.cleanPrint = textFingerprint(this.cleanHtml);
      const backToClean = this.cleanHtml !== undefined ? html === this.cleanHtml : !!this.cleanPrint && textFingerprint(html) === this.cleanPrint;
      if (backToClean) {   // nothing really changed (an automatic tidy-up, or undone again): no draft, nothing unsaved
        this.dirty = false;
        this.renderStatus();
        if (!this.wroteDraft) return Promise.resolve();   // (a draft of another version of the file is not this page's to remove)
        this.wroteDraft = false;
        return editorDrafts.remove(draftKey());
      }
      this.wroteDraft = true;
      livePages.start();   // (from the first draft on, other pages see that this one is open)
      this.draftWrites = (this.draftWrites || 0) + 1;   // (a write still running: leaving the page now asks first)
      return this.lastDraftWrite = editorDrafts.set(draftKey(), { html: new Blob([html]), at: Date.now(), base: fileFingerprint(), clean: this.cleanPrint, rev: this.revision || 0 }).then(result => { this.draftWrites--; this.draftCostMs = performance.now() - started; this.draftWritten(result !== undefined); if (result !== undefined) this.dropDeclinedDrafts(); });
    },
    /** Every few seconds: when this page has unsaved work and its draft is gone from the browser's storage, it is written again. */
    async keepOwnDraft() {
      if (!this.dirty || !this.model || !this.wroteDraft || this.draftFailed || this.draftPending || this.draftWrites > 0 || editorStorage.stalledAt) return;
      const kept = await editorDrafts.get(draftKey());
      if (kept === undefined && this.dirty && !this.draftPending && !(this.draftWrites > 0) && !editorStorage.stalledAt) this.flushDraft();
    },
    /** The older drafts that were only counted when this page took the newest one are older than the work it keeps now: removed,
        except one whose tab is open or has written it again since (its own time differs from the one seen). */
    async dropDeclinedDrafts() {
      const list = this.declinedDrafts;
      this.declinedDrafts = null;
      if (!list) return;
      for (const { key, at } of list) {
        if (key === draftKey()) continue;
        const draft = await editorDrafts.get(key);
        if (draft && draft.at === at && !livePages.ownerOpen(key, draft)) await editorDrafts.remove(key);
      }
    },
    /** After a draft write: a failure (blocked or full browser storage) shows in the status line and once as a message. */
    draftWritten(ok) {
      const failedBefore = this.draftFailed;
      this.draftFailed = !ok;
      if (ok) this.draftsOff = false;
      if (!ok && !failedBefore) showToast(ui('editor.draftFailed'));
      this.renderStatus();
      if (ok && !this.draftsPruned) { this.draftsPruned = true; pruneDrafts(); }
    },

