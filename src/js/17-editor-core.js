//@ Section 17: file helpers, UNDO tables, and the start of `editor`: model, open and close, browser settings and talk times (undo, redo and drafts: 17-editor-undo).
//@ uses: fitStageToWindow, dataBlocks, readPackedJson, CONFIG, editorCanvas, editorDrafts, deck, showToast, draftKey, imageSwaps, editorCode, editorInk, outputStem, translationMarks, editorLanguages, slideComponents, applyInterfaceTexts, whenIdle (from 21-audience-window, 01b-data-blocks, 01-config, 18-editor-canvas, 17-editor-storage, 02-state, 03c-interface, 15-images, 20e-editor-code, 17-editor-ink, 03-helpers, 17-editor-translate-run, 17-editor-languages, 07-cover-title, 04-texts)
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

  /** The slide's own speaker notes (aside.speaker-notes), or null when it has none. */
  function speakerNotesOf(scene) { return scene.querySelector(':scope > .speaker-notes'); }
  /** The slide's own speaker notes: made when missing (indented like the file, at the end of the slide); `onCreate(notes)` runs for a new one. */
  function ensureSpeakerNotes(scene, onCreate) {
    let notes = speakerNotesOf(scene);
    if (notes) return notes;
    const doc = scene.ownerDocument;
    notes = doc.createElement('aside');
    notes.className = 'speaker-notes';
    scene.append(doc.createTextNode('  '), notes, doc.createTextNode('\n    '));
    if (onCreate) onCreate(notes);
    return notes;
  }
  /** Takes the slide's own speaker notes out with the space ensureSpeakerNotes put round them. */
  function removeSpeakerNotes(scene) {
    const notes = speakerNotesOf(scene);
    if (!notes) return;
    const blank = node => !!node && node.nodeType === 3 && !node.textContent.trim();
    if (blank(notes.previousSibling)) notes.previousSibling.remove();
    if (blank(notes.nextSibling)) notes.nextSibling.remove();
    notes.remove();
  }
  /** Writes the speaker notes as one <p> per line of `text` (a string split at line breaks, or a list of lines); empty lines are left out.
      Nothing to write: the notes stay as they are, or go when `options.clear`. Options: `steps` ("2: text" lights up on click 2), `sample` (every line is a starter tip,
      or only those lines that were tips before), `clear`, `onCreate(notes)`. Returns the notes, or null when there are none. */
  function writeSpeakerNotes(scene, text, options) {
    const opts = options || {};
    const lines = (Array.isArray(text) ? text : String(text).split('\n')).map(line => String(line).trim()).filter(Boolean);
    if (!lines.length) {
      const old = speakerNotesOf(scene);
      if (old && opts.clear) { old.remove(); return null; }
      return old;
    }
    const notes = ensureSpeakerNotes(scene, opts.onCreate);
    const tips = new Set(opts.sample === 'kept' ? Array.from(notes.querySelectorAll('[data-sample]')).map(tip => tip.textContent.trim()) : []);
    notes.textContent = '';
    lines.forEach(line => {
      const paragraph = scene.ownerDocument.createElement('p');
      const step = opts.steps ? line.match(/^(\d+):\s*(.*)$/) : null;
      if (step) paragraph.setAttribute('data-note-step', step[1]);
      paragraph.textContent = step ? step[2] : line;
      if (opts.sample === true || tips.has(paragraph.textContent)) paragraph.setAttribute('data-sample', '');
      notes.appendChild(paragraph);
    });
    return notes;
  }

  /** Tells the page the work or the selection changed: a `editor-changed` or `editor-selection` event on document, at most once per frame, so typing stays fast. */
  const editorNotifyKinds = new Set();
  function editorNotify(kind) {
    if (!editorNotifyKinds.size) requestAnimationFrame(() => { const kinds = Array.from(editorNotifyKinds); editorNotifyKinds.clear(); kinds.forEach(each => document.dispatchEvent(new CustomEvent(each))); });
    editorNotifyKinds.add(kind);
  }

  /** This file's place in its line of saves (Earlier versions): the stamp of the editor's save that wrote it, else its fingerprint. */
  function fileLineage() { return deck.getAttribute('data-saved-at') || 'print:' + fileFingerprint(); }
  /** A short fingerprint of this file as it was opened, so a draft is only offered for the same file version. */
  function fileFingerprint() {
    if (!fileFingerprint.value) fileFingerprint.value = textFingerprint(originalHtml(false));
    return fileFingerprint.value;
  }
  /** fileFingerprint worked out in short tasks (about a megabyte each), so a click meanwhile is not kept waiting: the same value, kept for fileFingerprint. */
  async function fileFingerprintSoon() {
    if (fileFingerprint.value) return fileFingerprint.value;
    const text = originalHtml(false), step = 1 << 20;
    await pauseTask();
    let hash = FNV_START;
    for (let at = 0; at < text.length; at += step) {
      if (at) await pauseTask();
      hash = fnvHash(hash, text, at, Math.min(text.length, at + step));
    }
    if (!fileFingerprint.value) fileFingerprint.value = text.length + ':' + (hash >>> 0).toString(36);
    return fileFingerprint.value;
  }
  /** Lets the browser do other work (a click, a frame) before going on: a task of its own for what follows. */
  function pauseTask() { return window.scheduler && typeof scheduler.yield === 'function' ? scheduler.yield() : new Promise(done => setTimeout(done, 0)); }
  /** The Edit button was approached (prepareEditorOnApproach, section 23): in a free moment the file is read for the editor
      (editor.prepare). Not in a window that cannot edit (audience or extra window, preview copy) and not while presenting. */
  function prepareEditorSoon() {
    if (sync.isAudience || sync.view || deck.hasAttribute('data-preview-copy')) return;
    setTimeout(() => whenIdle(() => { if (!peerWindow() && !boothMode.on && !narratedPlay.on) runSafely('editor: prepare', () => editor.prepare()); }), CONFIG.editor.prepareAfterMs);
  }
  /** The editor's bars laid out once, off screen, in a free moment before E: the first layout of their words is slow (the system font
      in each weight, the fallback for ▶ ✓ …, every word shaped), and it made the editor's first frame wait. Called by editor.prepare. */
  function warmEditorFonts() {
    const sample = document.createElement('div');
    sample.className = 'editor editor-font-warm';
    sample.setAttribute('aria-hidden', 'true');
    sample.innerHTML = editor.topBarHtml() + editor.docksHtml() + editor.timelineHtml() + editor.bottomHtml();   // (markup only: nothing is wired, no listener)
    applyInterfaceTexts(sample);
    sample.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));   // (no id twice in the page, not even for a moment)
    deck.appendChild(sample);
    void sample.offsetWidth;   // (laid out once: the fonts are found and the words shaped now)
    sample.remove();
  }
  /** The editor's copy of the page as it was loaded, read in short tasks so a click meanwhile is not kept waiting: the page
      without the text of its big blocks (fonts, pictures, the main script) is parsed first, then each block gets its text back,
      one per task. The tree is the same as parsing the whole text at once (a script's or style's text is written and read as it is). */
  async function parseOriginalInSteps() {
    const copy = document.implementation.createHTMLDocument('').importNode(originalTree, true), big = [];
    copy.querySelectorAll('script, style').forEach((block, index) => {
      if (block.textContent.length < 65536) return;
      big.push([index, block.localName + '#' + block.id, block.textContent]);
      block.textContent = '';
    });
    const text = copy.outerHTML;
    await pauseTask();
    const model = new DOMParser().parseFromString(text, 'text/html');
    const blocks = model.querySelectorAll('script, style');
    for (const [index, name, text] of big) {
      const block = blocks[index];
      if (!block || block.localName + '#' + block.id !== name) return new DOMParser().parseFromString(originalHtml(), 'text/html');   // (never expected: the whole text then)
      await pauseTask();
      block.textContent = text;
    }
    return model;
  }
  const FNV_START = 0x811c9dc5 | 0;
  /** FNV-1a over the characters of `text` from `from` to `to`, going on from `hash` (a text hashed in parts gives the value of the whole). */
  function fnvHash(hash, text, from, to) {
    for (let i = from; i < to; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);   // (int32 all the way: the same value as unsigned steps, faster)
    return hash;
  }

  /** A short fingerprint of a text: its length and an FNV-1a hash over every character (any change gives another value).
      The last text's fingerprint is kept: Save asks for the same megabytes more than once (the write, then the record of it). */
  function textFingerprint(text) {
    const last = textFingerprint.last;
    if (last && last.text === text) return last.print;
    const print = text.length + ':' + (fnvHash(FNV_START, text, 0, text.length) >>> 0).toString(36);
    textFingerprint.last = { text, print };
    return print;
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

  /** This file's name without .html, e.g. "my-talk" (the start of the names of copies and versions). */
  function currentFileStem() { return currentFileName().replace(/\.html?$/i, ''); }

  /** A canvas as a blob of `type` (PNG by default, or JPEG at `quality`); fails with the "not drawn" message when the browser makes none. */
  function canvasToBlob(canvas, type, quality) {
    return new Promise((done, fail) => canvas.toBlob(blob => (blob ? done(blob) : fail(new Error(ui('pictures.notDrawn')))), type, quality));
  }

  /** The talk's title for every saved output (PowerPoint, reading version, show pack, carousel, video), in the language the editor shows: outputTitle of the model's title and first heading. */
  function editorTitle() {
    if (!editor.model) return shownTitle();
    const code = editorLanguages.code(), title = editor.model.querySelector('title'), first = editor.modelScenes()[0], heading = first && first.querySelector('h1');
    const shown = element => { const translated = code && element && deckLanguages.translationOf(element, code), holder = document.createElement('template'); if (!translated) return element ? element.textContent : ''; holder.innerHTML = translated.replace(/<br\s*\/?>/gi, ' '); return holder.content.textContent; };
    const own = shown(title), plain = title ? title.textContent.trim() : '';
    const pageTitle = plain === 'Presentation' && (own === ui('deck.untitled') || /^(Presentatie|Pr[ée]sentation|Präsentation|Presentación)$/i.test(own)) ? plain : own;   // (the default title in the slide language is still the default: the first heading names the files)
    return outputTitle(pageTitle, heading ? heading.getAttribute('aria-label') || shown(heading) : '', ui('deck.untitled'));
  }

  /** The start of every exported file's name (a preview tab: the one it was given): this file's name, or (a default name such as Presentation.html) the talk's title, made safe and short by fileStem; with a talk version (`route`), its name after a dash. */
  function exportStem(route) {
    return outputStem(deckStem(), route ? fileSlug(route.name || '') : '');
  }
  /** exportStem without a talk version. */
  function deckStem() {
    if (deck.getAttribute('data-preview-copy')) return deck.getAttribute('data-preview-copy');   // (a preview tab: the stem of the file it came from)
    const own = currentFileStem();
    return outputStem(/^(new-)?presentation(\s*\(\d+\))?$/i.test(own) ? fileStem(editorTitle()) || fileStem(own) : fileStem(own, 60));
  }

  /** The words of an undo or redo message: the step's label, and its slide only when a slide changed (`otherChildren`: the slides on the other side of the step; a theme or deck-wide change names none). */
  function stepMessageText(step, otherChildren, fallback) { const same = !!step.children && !!otherChildren && step.children.length === otherChildren.length && step.children.every((html, at) => html === otherChildren[at]); return (step.label || fallback) + (step.where && !step.themeChange && !same ? ' (' + step.where + ')' : ''); }

  /** The first row of a menu gets the keyboard; after a finger the focus ring stays away (a ring is for the keyboard). */
  let lastInputWasTouch = false;
  document.addEventListener('pointerdown', event => { lastInputWasTouch = event.pointerType === 'touch'; }, true);
  document.addEventListener('keydown', () => { lastInputWasTouch = false; }, true);
  function focusMenuRow(row) { row.focus(lastInputWasTouch ? { focusVisible: false } : undefined); }

  /** A menu or pop-up list placed on the screen: when it would reach below the window it moves up, and when it is
      taller than the window it gets the window's height and scrolls (the mouse wheel, or the arrow keys), so every
      item can be reached. Called by every menu after it is placed (menu bar, right-click, + Insert, History, easing).
      anchored: a menu that hangs from a button (menu bar, + Insert, History) keeps its place under it and only gets
      shorter, so it never covers the bar it belongs to. */
  function fitMenuOnScreen(menu, anchored) {
    if (!menu || menu.hidden) return;
    fitMenuHeight(menu, anchored);
    const cue = () => { menu.classList.remove('is-more-below'); menu.classList.toggle('is-more-below', menu.scrollHeight - menu.scrollTop - menu.clientHeight > 4); };   // (measured without the fade: its own pseudo-element changes the height)
       // (a fade at the bottom says the menu scrolls on)
    if (!menu.dataset.scrollCue) { menu.dataset.scrollCue = '1'; menu.addEventListener('scroll', cue, { passive: true }); }
    cue();
    requestAnimationFrame(cue);   // (again after the layout of the menu's items is done)
  }
  /** The height part of fitMenuOnScreen: where the menu goes and how tall it may be. */
  function fitMenuHeight(menu, anchored) {
    menu.style.maxHeight = '';
    if (anchored) {
      const below = window.innerHeight - Math.max(0, menu.getBoundingClientRect().top) - 16;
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
  const UNDO_DECK_ATTRIBUTES = ['style', 'data-routes', 'data-languages', 'data-rehearsal-audio', 'data-transcripts', 'data-speaker-roles', 'data-glossary', 'data-footer', 'data-footer-text', 'data-editor-guides', 'data-progress-line', 'data-loop', 'data-font-headings', 'data-font-text', 'data-text-scale', 'data-talk-minutes', 'data-optional-chapters', 'data-decimal', 'data-deck-id', 'data-thousands'];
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

  /** What editor.pickFile answers when the browser would not open its save window (the caller saves a download instead). */
  const PICKER_FAILED = { pickerFailed: true };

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
    /** The layouts of + New slide (the SLIDE TEMPLATES block of the model). */
    templateScenes() {
      const block = this.model.getElementById('slideTemplates');
      return block ? Array.from(block.content.querySelectorAll('section.scene')) : [];
    },
    /** How many layouts + New slide offers: its "All" count (the layouts and the blank slide), also said by the welcome tips and the tour. */
    layoutCount() { return this.layoutScenes().length + 1; },
    /** The layouts that have a tile in + New slide: all but the second slide of a pair (data-pair-of: the morph's "after"; the first slide adds both). */
    layoutScenes() { return this.templateScenes().filter(scene => !scene.hasAttribute('data-pair-of')); },
    /** The pictures and videos of the model (the ASSETS block). */
    modelAssets() { return readAssetsOf(this.model); },
    /** The animations of the model (the ANIMATIONS block): { name: definition }. */
    animations() {
      return JSON.parse(JSON.stringify(dataBlocks.read('deckAnimations', {}, this.model)));   // (a copy: callers change it, then save it)
    },
    /** Your own text styles (the TEXT STYLES block): { key: { name, values } }. */
    textStyles() {
      return JSON.parse(JSON.stringify(dataBlocks.read('deckTextStyles', {}, this.model)));   // (a copy: callers change it, then save it)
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
      liveCamera.stopAll();   // (the camera of the talk goes off)
      if (!this.model || this.modelLoading) await (this.modelLoading || (this.modelLoading = this.loadModel().finally(() => { this.modelLoading = null; })));   // (a second E press waits for the same question)
      dataBlocks.remember(this.model);   // (the data blocks that cannot be read as opened: every save writes their text back, also after a change made to one)
      await Promise.all([...EDITOR_PACKED_BLOCKS.map(id => readPackedJson(id, this.model)), readPackedJson('deckIconLibrary')]);   // the packed data blocks, unpacked once (read at once from then on: packedJsonNow)
      this.takeBrowserSettings();
      runSafely('translation marks', () => translationMarks.markUnmarked(this.model, editorLanguages.list().map(entry => entry.code)));   // (translations of an older file: checked as they are, so a later edit of the original shows them as changed)
      if (!this.element) this.build();
      this.element.hidden = false;
      deck.classList.add('is-editing');
      editorTabLock.take();   // (another tab editing this file: a warning, here and there)
      runSafely('dock layout', () => editorCommands.applyLayout());   // (the window may have another size than when it closed: docks and the message centre follow)
      phoneView.hideStageWords(null);   // (the phone's aria-hidden marks on the live slide come off: the editor has its own slide)
      stage.inert = true;   // (the slides behind the editor leave the accessibility tree: the editor's own slide is its one main part)
      runSafely('form view', () => editorForm.onOpen());   // a phone opens in the form view (section 20g)
      if (!document.hidden) await new Promise(done => requestAnimationFrame(() => setTimeout(done)));   // (the editor's bars are painted first, the slide in the next task: no long task)
      if (!this.isOpen()) return;   // (closed meanwhile)
      const wanted = this.modelScenes().find(scene => scene.getAttribute('data-name') === (sceneName || (currentScene() && currentScene().dataset.name)));
      this.select(wanted || this.modelScenes()[0], true);   // (drawn once below, after the code tab has the file's CSS)
      editorCode.onOpen();   // the page shows the file's own CSS as the editor has it (section 20e)
      this.renderAll(null, 'open');   // the slide and the status
      editorWelcome.expect();   // (an Esc or a click before the start screen would show: it stays away)
      this.openInSteps([   // the rest one task each, after a frame each (no task keeps a click waiting long); what you see first: the list and the panel
        () => { if (this.redrawParts.has('list')) this.renderSlideList(); },   // (drawn already, e.g. by a redraw after a change: not again)
        () => { if (this.redrawParts.has('panel')) this.renderPanel(); },
        () => runSafely('welcome', () => editorWelcome.onOpen()),   // the first time in this browser: the start screen and coach marks (section 20e); before the slow step below, so it shows at once
        () => {   // the file as it was opened (with this browser's settings written in): a draft is only kept when the work differs from it
          if (this.cleanHtml === undefined && !this.dirty) this.cleanHtml = this.serialize();
          if (this.cleanHtml !== undefined) editorVersions.keepWhenOpened(this.cleanHtml);   // Earlier versions: "When you opened it"
        },
        () => { editorHelp.onOpen();   // What's new, once after an update (section 20e)
        },
      ]);
    },
    /** Runs the opening's other `steps` one per task, each after a frame was painted, while this opening's editor stays open. */
    openInSteps(steps) {
      const ticket = this.openTicket = (this.openTicket || 0) + 1;
      const next = () => requestAnimationFrame(() => setTimeout(() => {
        if (ticket !== this.openTicket || !this.isOpen()) return;
        runSafely('editor: open', steps.shift());
        if (steps.length) next();
      }));
      next();
    },
    /** Close asked for by the author (Esc twice, Close): with changes not in the file yet, a question first: keep editing, save, or close (the draft waits). */
    async askToClose() {
      if (!this.element || this.element.hidden) return;
      if (!this.dirty) { this.close(); return; }
      editorCanvas.finishTyping();
      editorCommands.hideTextBar();   // (the bold/italic bar of a title in edit stays below the question)
      if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
      const choice = await askChoice(ui(this.draftFailed ? 'editor.closeAskNoDraft' : 'editor.closeAsk'), [['save', 'editor.closeAskSave'], ['stay', 'editor.closeAskStay'], ['close', 'editor.closeAskClose']], 'stay', this.element.querySelector('.editor-bar [data-action="close"]'));   // (Save is the main button; the question hangs under the Close button)
      if (choice === 'save') this.save();
      else if (choice === 'close') this.close();
      else this.focusRegion(0, true);
    },
    /** Closes the editor: dialogs, menus and tours end, the presentation shows the slide that was being edited. */
    close() {
      if (!this.element) return;
      editorTour.end();
      editorWelcome.onClose();
      editorTools.stopPlaying();   // (a ▶ Play on the canvas ends: no media keeps sounding, the run-time animation style goes)
      editorEffects.endPreview();   // (so does an effect's preview box)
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
      document.dispatchEvent(new CustomEvent('editor-closed'));   // (panels that follow the editor, the AI assistant, close)
      deck.classList.remove('is-editing');
      fitStageToWindow();   // (the window may have been resized while the editor was open)
      editorTabLock.drop();
      stage.inert = false;
      const at = editedName ? scenes.findIndex(scene => scene.getAttribute('data-name') === editedName) : -1;
      if (at >= 0 && at !== state.currentIndex) goToSlide(at);   // (the talk opens on the slide you were editing)
      editorTouch.onClose();   // (the touch wording, the toast room and the history step of a sheet go with the editor)
      slideComponents.resume();   // (a theme picked in the editor: the slide on screen fits its cover title now, the others in free moments)
      focusReturn.restore(this.returnFocus);   // the control that opened the editor, or the slides
      this.returnFocus = null;
      if (this.titleBefore) document.title = this.titleBefore;   // the presentation's own title again
      if (this.dirty) showToast(ui(this.draftFailed ? 'editor.draftFailed' : 'editor.closedWithDraft'), null, { label: ui('editor.closedReopen'), run: () => this.open() });   // (a button: the message stays long enough to be read)
    },
    /** The file as it was opened, or a draft kept from before (only a draft of this same file version). One question about
        the newest draft (older ones, of another tab or an earlier visit, are only counted): continue with it, keep it
        for later, or discard them all. Drafts kept for later go when this page writes a newer one (flushDraft). */
    async loadModel() {
      this.model = await (this.preparedModel || parseOriginalInSteps()).catch(() => new DOMParser().parseFromString(originalHtml(), 'text/html'));
      this.preparedModel = null;
      this.dropOpenLanguage(this.model);
      // (a draft of another version of the file is not offered: it stays under its own key for that version)
      const drafts = await readDrafts();
      this.draftsOff = !!editorStorage.stalledAt;   // (the browser's storage did not answer: no drafts to offer, none kept; the status line says so)
      if (!drafts.length) return;
      const { key, draft } = drafts[0];
      const at = new Date(draft.at), today = at.toDateString() === new Date().toDateString();
      const what = await draftSummary(draft).catch(() => '');   // (which work it is: its first title and its number of slides)
      const choice = await askAboutDraft(today ? formatClockTime(at) : at.toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), drafts.length - 1, what);   // (not from today: the day too)
      if (choice === 'discard') { for (const old of drafts) await editorDrafts.remove(old.key); return; }
      if (choice !== 'restore') return;   // "Not now": every draft stays for the next time (only age removes them: pruneDrafts)
      const model = new DOMParser().parseFromString(await draftText(draft), 'text/html');
      if (!['deck', 'stage', 'deckAssets'].every(id => model.getElementById(id))) {   // a cut-off or damaged draft: said so, removed, the file opens
        showToast(ui('editor.draftUnreadable'));
        await editorDrafts.remove(key);
        return;
      }
      this.dropOpenLanguage(model);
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
    /** A file opened for editing loses data-open-language (a copy's mark: the author's own file never keeps it). */
    dropOpenLanguage(model) { const element = model && model.getElementById('deck'); if (element) element.removeAttribute('data-open-language'); },
    /** The file read for the editor ahead, in a free moment once the Edit button is approached (prepareEditorSoon): E then opens without that wait. */
    prepare() {
      if (this.model || this.preparedModel || this.modelLoading || deck.classList.contains('is-editing')) return;
      this.preparedModel = parseOriginalInSteps();   // (a promise: short tasks, so a click meanwhile does not wait)
      this.preparedModel.then(() => [...EDITOR_PACKED_BLOCKS, 'deckIconLibrary'].forEach(id => readPackedJson(id)), () => {});   // (unpacked once, in the background: the editor finds them ready)
      whenIdle(() => { if (!this.element) runSafely('editor fonts', warmEditorFonts); });   // (the editor's first frame does not wait for its fonts and words)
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
        const talk = storage.read(CONFIG.storageKeys.talkMinutes);   // (the talk length of Settings › Talk › Talk length)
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

