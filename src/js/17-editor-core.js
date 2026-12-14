//@ Section 17: file helpers and UNDO tables (the `editor` object starts in 17-editor-core-editor).
//@ uses: fitStageToWindow, dataBlocks, readPackedJson, CONFIG, editorCanvas, editorDrafts, deck, showToast, draftKey, imageSwaps, editorCode, editorInk, outputStem, translationMarks, editorLanguages, slideComponents, applyInterfaceTexts, whenIdle (from 21-audience-window, 01b-data-blocks, 01-config, 18-editor-canvas, 17-editor-storage, 02-state, 03c-interface, 15-images, 20e-editor-code, 17-editor-ink, 03-helpers, 17-editor-translate-run, 17-editor-languages, 07-cover-title, 04-texts, 03-helpers-data)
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

