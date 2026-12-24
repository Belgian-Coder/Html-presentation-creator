//@ Section 17: file helpers and UNDO tables (the `editor` object starts in 17-editor-core-editor).
//@ uses: fitStageToWindow, dataBlocks, readPackedJson, CONFIG, editorCanvas, editorDrafts, deck, showToast, draftKey, imageSwaps, editorCode, editorInk, outputStem, translationMarks, editorLanguages, slideComponents, applyInterfaceTexts, whenIdle, fileSlug, editor (from 21-audience-window, 01b-data-blocks, 01-config, 18-editor-canvas, 17-editor-storage, 02-state, 03c-interface, 15-images, 20e-editor-code, 17-editor-ink, 03-helpers, 17-editor-translate-run, 17-editor-languages, 07-cover-title, 04-texts, 03-helpers-data, 17-editor-core-editor)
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
  function speakerNotesOf(scene) { return scene.querySelector(':scope > .speaker-notes') || scene.querySelector('.speaker-notes'); }   // (also notes written inside the slide's content: the exports and the presenter view read those too)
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
      Nothing to write: the notes stay as they are, or go when `options.clear`. Options: `steps` ("2: text" lights up on click 2, noteLinesOf), `sample` (every line is a starter tip,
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
      const step = opts.steps ? noteLinesOf(line)[0] : null;
      if (step && step.step) paragraph.setAttribute('data-note-step', String(step.step));
      paragraph.textContent = step ? step.text.trim() : line;
      if (opts.sample === true || tips.has(paragraph.textContent)) paragraph.setAttribute('data-sample', '');
      notes.appendChild(paragraph);
    });
    return notes;
  }

  /* ---- Speaker notes as lines (round 251) ----
     A line of the notes text is "2: words" for words said at click 2 (a space after the colon: "10:30 coffee" stays words), and "\2: words"
     for words that start that way without a click. Writing lines into the notes keeps every paragraph or list item whose words did not
     change, and changes only the typed part of one that did, so bold words, links and lists stay. */
  /** The lines of a notes text: [{ step, text }], step 0 for a line without a click ("\2: words" is the words "2: words"). */
  function noteLinesOf(text) {
    return String(text || '').split('\n').map(line => {
      if (/^\s*\\\\?\d{1,2}\s*:(\s|$)/.test(line)) return { step: 0, text: line.replace('\\', '') };
      const found = /^\s*(\d{1,2})\s*:(?:\s(.*))?$/.exec(line);
      return found && Number(found[1]) > 0 ? { step: Number(found[1]), text: found[2] || '' } : { step: 0, text: line };
    });
  }
  /** The notes text of `lines` ([{ step, text }]): "2: words" for a line at click 2, a "\" before words that would read as a click; empty lines at the end left out. */
  function noteLinesText(lines) {
    const rows = lines.map(line => { const words = String(line.text).replace(/\n/g, ' '); return line.step ? line.step + ': ' + words : /^\s*\\?\d{1,2}\s*:(\s|$)/.test(words) ? '\\' + words : words; });
    while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
    return rows.join('\n');
  }
  /** Which old line each new line keeps ([index or -1] for `after`): the same words and step in the same order first, then the lines left in between by place (an edited line). */
  function noteLinesMatch(before, after) {
    const same = (a, b) => a.step === b.step && a.text.trim() === b.text.trim();
    const table = Array.from({ length: before.length + 1 }, () => new Array(after.length + 1).fill(0));
    for (let i = before.length - 1; i >= 0; i--) for (let j = after.length - 1; j >= 0; j--) table[i][j] = same(before[i], after[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    const kept = new Array(after.length).fill(-1), pairs = [];
    for (let i = 0, j = 0; i < before.length && j < after.length;) {
      if (same(before[i], after[j])) { kept[j] = i; pairs.push([i, j]); i++; j++; } else if (table[i + 1][j] >= table[i][j + 1]) i++; else j++;
    }
    pairs.push([before.length, after.length]);
    let fromOld = 0, fromNew = 0;
    pairs.forEach(([i, j]) => { for (let k = 0; k < Math.min(i - fromOld, j - fromNew); k++) kept[fromNew + k] = fromOld + k; fromOld = i + 1; fromNew = j + 1; });
    return kept;
  }
  /** The one change from `before` to `after`: { start, end, insert } (the words from start to end of `before` become `insert`). */
  function textSpliceOf(before, after) {
    let start = 0;
    while (start < before.length && start < after.length && before[start] === after[start]) start++;
    let tail = 0;
    while (tail < before.length - start && tail < after.length - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
    return { start, end: before.length - tail, insert: after.slice(start, after.length - tail) };
  }
  /** Changes the words of `element` from character `start` to `end` into `insert`, in its own text (the bold word or link round it stays). */
  function spliceElementText(element, start, end, insert) {
    const doc = element.ownerDocument, walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT), range = doc.createRange();
    let at = 0, first = null, firstOffset = 0, node;
    while ((node = walker.nextNode())) {
      const length = node.nodeValue.length;
      if (!first && start <= at + length) { first = node; firstOffset = start - at; range.setStart(node, firstOffset); }
      if (first && end <= at + length) { range.setEnd(node, end - at); break; }
      at += length;
    }
    if (!first) { element.append(doc.createTextNode(insert)); return; }
    range.deleteContents();
    first.insertData(Math.min(firstOffset, first.nodeValue.length), insert);
    element.querySelectorAll('b, strong, i, em, u, s, mark, span, a, code, small, sub, sup').forEach(inline => { if (!inline.textContent && !inline.querySelector('img, br, svg')) inline.remove(); });   // (an inline part whose words were all deleted)
  }
  /* ---- Every word of the notes is a line (round 252) ----
     Notes written by hand or pasted may hold a heading, a quote, a div, bare words or a list item with a sub-list. Each block with no block inside
     it is a line; words outside any line (bare text, a list item's own words before its sub-list) get a <p> of their own on the first write, so the
     notes pane and the Notes field show every word and nothing unseen is ever deleted with the lines that were emptied. */
  const NOTE_LINE_TAGS = /^(p|li|h[1-6]|blockquote|div|dt|dd|pre|figcaption|caption|td|th|address|summary)$/;
  const NOTE_BOX_TAGS = /^(ul|ol|dl|table|thead|tbody|tfoot|tr|section|article|figure|header|footer|aside|nav|details|main|hr)$/;
  /** True for a block of the notes (a line or a box of lines), not words inside a line. */
  function isNoteBlock(node) { return !!node && node.nodeType === 1 && (NOTE_LINE_TAGS.test(node.localName) || NOTE_BOX_TAGS.test(node.localName)); }
  /** True when `node` holds a block of the notes somewhere inside it. */
  function holdsNoteBlock(node) { return !!node && node.nodeType === 1 && Array.from(node.childNodes).some(child => isNoteBlock(child) || holdsNoteBlock(child)); }
  /** Puts the words of the notes `box` that lie outside any line into a line of their own (a <p>, an <li> in a list); returns `box`. */
  function wrapLooseNoteWords(box) {
    const kids = Array.from(box.childNodes), blocky = child => isNoteBlock(child) || holdsNoteBlock(child);
    if (NOTE_LINE_TAGS.test(box.localName) && !kids.some(blocky)) return box;   // (a line: its words are its own)
    let run = [];
    const close = () => {
      const worded = run.map(node => (node.nodeType === 1 || node.nodeType === 3) && !!node.textContent.trim());
      const first = worded.indexOf(true), last = worded.lastIndexOf(true);
      if (first >= 0) {
        const doc = box.ownerDocument, line = doc.createElement(/^(ul|ol)$/.test(box.localName) ? 'li' : 'p'), head = run[first], tail = run[last];
        box.insertBefore(line, head);
        const lead = head.nodeType === 3 ? /^\s*/.exec(head.data)[0] : '', trail = tail.nodeType === 3 ? /\s*$/.exec(tail.data)[0] : '';   // (the spaces round the words stay outside the line, as the file was indented)
        if (lead) { head.data = head.data.slice(lead.length); box.insertBefore(doc.createTextNode(lead), line); }
        if (trail) { tail.data = tail.data.slice(0, tail.data.length - trail.length); box.insertBefore(doc.createTextNode(trail), line.nextSibling); }
        run.slice(first, last + 1).forEach(node => line.appendChild(node));
      }
      run = [];
    };
    kids.forEach(child => { if (blocky(child)) { close(); wrapLooseNoteWords(child); } else run.push(child); });
    close();
    return box;
  }
  /** The lines of the notes `box`: every line block with no block inside it (an empty one only when it is a paragraph or list item). */
  function noteLineNodes(box) {
    return Array.from(box.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, blockquote, div, dt, dd, pre, figcaption, caption, td, th, address, summary'))
      .filter(node => !holdsNoteBlock(node) && (/^(p|li)$/.test(node.localName) || !!node.textContent.trim()));
  }
  /** The lines of the notes `notes` as [{ step, text }] without changing them (a copy gets the loose words wrapped). */
  function noteLinesOfNotes(notes) {
    return noteLineNodes(wrapLooseNoteWords(notes.cloneNode(true))).map(line => ({ step: Number(line.getAttribute('data-note-step')) || 0, text: line.textContent.trim() }));
  }
  /** Writes `lines` ([{ step, text }]) into the notes `notes`: paragraphs and list items kept as they are where their words stay, an edited one changed only where it was typed,
      a new line made after the line before it (a list item after a list item). Empty lines are left out; a box (list, quote) left without words goes with them. */
  function mergeSpeakerNotes(notes, lines) {
    const doc = notes.ownerDocument, wanted = lines.filter(line => String(line.text).trim());
    const nodes = noteLineNodes(wrapLooseNoteWords(notes));
    const kept = noteLinesMatch(nodes.map(node => ({ step: Number(node.getAttribute('data-note-step')) || 0, text: node.textContent })), wanted);
    const used = new Set(kept.filter(index => index >= 0)), emptied = [];
    nodes.forEach((node, index) => { if (used.has(index)) return; emptied.push(node.parentNode); node.remove(); });
    emptied.forEach(box => { for (let at = box; at && at !== notes && at.parentNode && !at.textContent.trim() && !(at.querySelector && at.querySelector('img, svg, video, audio, canvas, iframe, hr')); ) { const up = at.parentNode; at.remove(); at = up; } });
    let before = null;
    wanted.forEach((line, index) => {
      let node = kept[index] >= 0 ? nodes[kept[index]] : null;
      const words = String(line.text).trim();
      if (node) {
        const full = node.textContent, lead = full.length - full.trimStart().length, old = full.trim();
        if (old !== words) { const change = textSpliceOf(old, words); spliceElementText(node, lead + change.start, lead + change.end, change.insert); node.removeAttribute('data-sample'); }
      } else {
        const next = before ? null : nodes.find((other, at) => used.has(at));
        const anchor = before || next;
        node = doc.createElement(anchor && /^LI$/i.test(anchor.tagName) ? 'li' : 'p');
        node.textContent = words;
        if (before) before.after(node);
        else if (next) next.before(node);
        else notes.append(node);
      }
      if (line.step) node.setAttribute('data-note-step', String(line.step)); else node.removeAttribute('data-note-step');
      before = node;
    });
    return notes;
  }
  /** Speaker notes written as HTML (a translation in data-tr-<code>) in an inert box, an <aside> in a template, to read or write their lines. */
  function notesBoxOf(html) {
    const box = document.createElement('template');
    box.innerHTML = '<aside>' + (html || '') + '</aside>';
    return box.content.firstElementChild;
  }
  /** The lines of speaker notes written as HTML: "text", or "2: text" for a line that comes on click 2 (every word a line, as in the notes themselves). */
  function notesHtmlLines(html) {
    const lines = noteLinesOfNotes(notesBoxOf(html)).filter(line => line.text);
    return lines.length ? noteLinesText(lines).split('\n') : [];
  }
  /** Speaker notes written as HTML with the lines of `text` merged into them (mergeSpeakerNotes): the HTML again ('' when no word is left). */
  function notesHtmlMerged(html, text) {
    const box = mergeSpeakerNotes(notesBoxOf(html), noteLinesOf(text));
    return box.textContent.trim() ? box.innerHTML : '';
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
    const name = addressFileName();
    return /\.html?$/i.test(name) ? name : CONFIG.copyFileName;
  }

  /** Round 291: the name the first save of a fresh talk suggests (Start fresh or From my notes in the shipped Presentation.html): its first slide's title as a file name ("project-aurora.html"), or '' when this page has a name of its own or the talk is not that fresh one (Undo brought the old one back). */
  function freshFileName() {
    const source = freshNameSource();
    if (!source) return '';
    const stem = fileSlug(source.own || editor.model.title || '').slice(0, 60).replace(/-+$/, '');   // (accents folded: "Présentation" is "presentation")
    return (stem && stem !== 'presentation' ? stem : 'my-presentation') + '.html';   // (a title that gives no name of its own, such as "Presentation" or one without Latin letters: never the example's file)
  }

  /** The slide whose heading names a fresh talk ({ slide, pinned, own }: the pinned slide, else the first; own = its heading's words when typed, not a layout's example), or null when the talk is not that fresh one (freshFileName). */
  function freshNameSource() {
    if (!editor.freshDeckId || !editor.model || currentFileName() !== CONFIG.copyFileName || !deck.hasAttribute('data-sample-deck')) return null;   // (only the example as shipped: a user's own Presentation.html keeps its name, G3)
    const deckElement = editor.model.getElementById('deck');
    if (!deckElement || deckElement.getAttribute('data-deck-id') !== editor.freshDeckId) return null;
    const scenesNow = editor.modelScenes(), pin = editor.freshNameSlide && editor.freshNameSlide.deckId === editor.freshDeckId ? editor.freshNameSlide : null;
    const pinned = pin ? scenesNow.find(scene => scene.getAttribute('data-name') === pin.name) || null : null;   // (round 306: the slide whose heading gave the name keeps giving it, also when another slide becomes the first)
    const slide = pinned || scenesNow[0], heading = slide && slide.querySelector('h1, h2');
    return { slide, pinned, own: heading && !heading.closest('[data-sample]') ? heading.textContent.replace(/\s+/g, ' ').trim() : '' };
  }

  /** After a change: the first slide whose own heading names a fresh talk is pinned by its name (editor.renameLinks moves the pin when the slide is renamed), so the name stays when slide 1 moves down. */
  function pinFreshName() {
    const source = freshNameSource();
    if (source && !source.pinned && source.own && source.slide) editor.freshNameSlide = { deckId: editor.freshDeckId, name: source.slide.getAttribute('data-name') };
  }

  /** Round 291 G1: the file a fresh talk was saved into ({ handle, name, record, deckId }, editor.bindFreshFile), while the work is still that talk (Undo of Start fresh brings the example back: null). */
  function boundFreshFile() {
    const bound = editor.freshFile, deckElement = bound && editor.model && editor.model.getElementById('deck');
    return deckElement && deckElement.getAttribute('data-deck-id') === bound.deckId ? bound : null;
  }

  /** The name a save of this page suggests: the file a fresh talk was saved into (boundFreshFile), a fresh talk's own name (freshFileName), else this file's. */
  function saveFileName() { const bound = boundFreshFile(); return bound ? bound.name : freshFileName() || currentFileName(); }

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
  function stepMessageText(step, otherChildren, fallback) { const same = !!step.children && !!otherChildren && step.children.length === otherChildren.length && step.children.every((html, at) => html === otherChildren[at]); return (step.label || fallback) + (step.where && !step.themeChange && !same ? ', ' + step.where : ''); }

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
    return slugWords(text, /[^\p{L}\p{N}]+/gu);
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

  /** A copied slide's drawings (inline SVG) keep their gradients, clips and reused shapes: each id inside one gets `suffix`, and what points at it in the slide follows. */
  function ownDrawingIds(scene, suffix) {
    const renamed = new Map();
    scene.querySelectorAll('[id]').forEach(element => {
      if (!element.closest('svg') || !element.getAttribute('id')) return;
      const id = element.getAttribute('id');
      renamed.set(id, id.replace(/--copy-[a-z0-9]{4}$/, '') + '--copy-' + suffix);
      element.setAttribute('id', renamed.get(id));
    });
    if (!renamed.size) return;
    const follow = text => String(text).replace(/url\((\s*["']?)#([^"')\s]+)/g, (all, open, id) => (renamed.has(id) ? 'url(' + open + '#' + renamed.get(id) : all));
    [scene, ...scene.querySelectorAll('*')].forEach(element => {
      Array.from(element.attributes || []).forEach(({ name, value }) => {
        const next = /(^|:)href$/.test(name) && value.startsWith('#') && renamed.has(value.slice(1)) ? '#' + renamed.get(value.slice(1)) : follow(value);
        if (next !== value) element.setAttribute(name, next);
      });
      if (element.localName === 'style') element.textContent = follow(element.textContent).replace(/#([\w-]+)(?=[^{};]*\{)/g, (all, id) => (renamed.has(id) ? '#' + renamed.get(id) : all));
    });
  }

  /** True when the deck ids are those of one talk (a copy keeps the id plus "-copy-…"). The example's own id "presentation" is on many unrelated files: the titles must match too. */
  function sameTalkAs(mine, theirs, myTitle, theirTitle) {
    const id = value => String(value || '').replace(/-copy-[a-z0-9]+$/, '');
    return !!id(theirs) && id(theirs) === id(mine) && (id(mine) !== 'presentation' || myTitle === theirTitle);
  }

  /** "1:30" for the time fields. */
  function secondsToField(seconds) { return formatMinutesSeconds(Math.max(0, Number(seconds) || 0)); }

  /** What an undo step takes back besides the slides: the attributes of #deck (talk versions, languages, recordings kept in the file, speakers' roles, footer, guides, fonts, text size, talk length …) ... */
  const UNDO_DECK_ATTRIBUTES = ['style', 'data-routes', 'data-languages', 'data-rehearsal-audio', 'data-transcripts', 'data-speaker-roles', 'data-glossary', 'data-footer', 'data-footer-text', 'data-editor-guides', 'data-progress-line', 'data-loop', 'data-font-headings', 'data-font-text', 'data-text-scale', 'data-talk-minutes', 'data-optional-chapters', 'data-decimal', 'data-deck-id', 'data-thousands', 'data-smart-transitions', 'data-cam', 'data-auto-zoom'];
  /** ... and the data blocks: [id, the text of a block that did not exist then, how its text goes back]. */
  const UNDO_BLOCKS = [
    ['deckAnimations', '', text => { editor.model.getElementById('deckAnimations').textContent = text; }],
    ['deckTextStyles', '\n{}\n', text => editor.saveTextStyles(parseJsonOr(text, {}))],
    ['deckTables', '\n{}\n', text => writeDataBlock('deckTables', text)],
    ['deckBlocks', '\n{}\n', text => writeDataBlock('deckBlocks', text)],
    ['deckCustomCss', '', text => editorCode.saveDeckCss(text)],
    ['deckCustomJs', '', text => editorCode.saveDeckJs(text)],
    ['deckAssets', '', text => { editor.model.getElementById('deckAssets').textContent = text; }],
    ['deckFonts', '', text => { editor.model.getElementById('deckFonts').textContent = text; }],   // (Make this file smaller: the fonts of unused themes)
    ['slideTemplates', '', text => { editor.model.getElementById('slideTemplates').innerHTML = text; }],   // (+ Slide layouts: Save as layout)
  ];
  /** The text of a data block as Undo keeps it (a template holds its slides as HTML, not as text of its own). */
  function undoBlockText(node) { return node.content ? node.innerHTML : node.textContent; }
  /** The part of a list that changed from `before` to `after` (two lists of texts): { start, endBefore, endAfter }, the same items before
      `start` and from `endBefore` / `endAfter` to the end (Undo replaces only the slides between them). */
  function changedRange(before, after) {
    let start = 0, endBefore = before.length, endAfter = after.length;
    while (start < endBefore && start < endAfter && before[start] === after[start]) start++;
    while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) { endBefore--; endAfter--; }
    return { start, endBefore, endAfter };
  }

