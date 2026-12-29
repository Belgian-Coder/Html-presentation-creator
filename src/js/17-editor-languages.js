//@ Section 17: editorLanguages (translations, the Slide tab's fields): the stored form, units, rows, progress and text conversion (the object continues in 17-editor-languages-canvas).
//@ uses: editor, deckLanguages, aiDeck, LANGUAGE_NAMES, deck, scenes, translationMarks, notesHtmlLines, noteLinesOf, notesHtmlMerged, escapeHtml, ui, showToast (from 17-editor-core-editor, 17-editor-core, 17-editor-ai-deck, 04b-languages, 03c-interface, 18-editor-canvas, 02-state, 17-editor-translate-run, 03-helpers, 04-texts)
//@ where: editor-only
  /* ---- Languages of the slides (the page's side is deckLanguages, section 4b) ----
     The editor's model always holds every language in its stored form: the text as written, and each translation on its
     element as data-tr-<code>. The language switcher in the top bar picks what the canvas, the slide list, the Slide tab's
     title and notes, the reading version and the pictures show. On the canvas (showOnCanvas) each text that can be translated
     keeps its original in data-tr-orig and shows its translation; a text without one shows the original, greyed. Typing
     changes only the language shown: cleanCopy (restoreFromCanvas) turns what was typed into data-tr-<code> again and puts
     the original back, so writeBack and the undo steps only ever see the stored form. Translations… is the table of all
     texts (original | translation) with progress, CSV / XLIFF export and import (one undo step) and Copy original. */
  /** The little words of a language (articles, prepositions, conjunctions, pronouns and the lead-ins of an example heading). */
  const LITTLE_WORDS = {
    en: 'a an the this that these those here there is are was it its s our your my their we you i to of for in on at by with and or but from about into as all meet welcome scan see view',
    nl: 'de het een t dit dat deze die hier daar is zijn was ons onze uw je jouw mijn hun wij we jij ik van voor in op aan met en of maar uit naar om bij over tot door als alle maak kennis welkom scan scannen zie bekijk',
    fr: 'le la les l un une des du de d ce cet cette ces c ça voici voilà il y a est sont et ou mais pour par avec en dans sur au aux à notre nos votre vos mon ma mes leur leurs qui que qu nous vous je j tout tous découvrez rencontrez bienvenue scannez scanner voir',
  };
  /** True when every word of `text` is a little word of the language `code` (any of them for another language): "Voici", "Here is", "Scannez pour les". */
  function onlyLittleWords(text, code) {
    const words = new Set((LITTLE_WORDS[String(code).slice(0, 2)] || Object.values(LITTLE_WORDS).join(' ')).split(' '));
    return String(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).every(word => words.has(word));
  }

  /** Bakes the language into the masters of the reusable blocks (the deckBlocks JSON of `copy`): written in when `shown`, the other languages taken out. The block data read is never changed (a clone). */
  function bakeBlockMasters(copy, code, shown) {
    const blocksNode = copy.getElementById('deckBlocks'), read = dataBlocks.read('deckBlocks', null, copy);
    const blocks = read && JSON.parse(JSON.stringify(read));
    if (!blocksNode || !blocks || !Array.isArray(blocks.blocks) || !blocks.blocks.some(entry => entry && typeof entry.html === 'string' && entry.html.includes('data-tr-'))) return;
    blocks.blocks.forEach(entry => {
      if (!entry || typeof entry.html !== 'string' || !entry.html.includes('data-tr-')) return;
      const holder = document.createElement('template');
      holder.innerHTML = entry.html;
      if (shown) deckLanguages.showIn(holder.content, code);
      holder.content.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => { if (/^data-tr-/.test(attribute.name)) element.removeAttribute(attribute.name); }));
      entry.html = holder.innerHTML;
    });
    blocksNode.textContent = '\n{"blocks": [\n' + blocks.blocks.map(entry => '  ' + dataJson(entry)).join(',\n') + '\n]}\n';
  }
  /** Takes one language out of the + Slide layouts and the reusable block masters of `doc`. */
  function dropStoredLanguage(doc, code) {
    const names = ['data-tr-' + code, 'data-feedback-' + code, 'data-transcript-' + code];
    const strip = root => { names.forEach(name => root.querySelectorAll('[' + name + ']').forEach(element => element.removeAttribute(name))); translationMarks.dropLanguage(root, code); };
    const layouts = doc.getElementById('slideTemplates');
    if (layouts && layouts.content) strip(layouts.content);
    const node = doc.getElementById('deckBlocks'), read = dataBlocks.read('deckBlocks', null, doc);
    const blocks = read && JSON.parse(JSON.stringify(read));
    if (!node || !blocks || !Array.isArray(blocks.blocks) || !blocks.blocks.some(entry => entry && typeof entry.html === 'string' && names.some(name => entry.html.includes(name)))) return;
    blocks.blocks.forEach(entry => {
      if (!entry || typeof entry.html !== 'string') return;
      const holder = document.createElement('template');
      holder.innerHTML = entry.html;
      strip(holder.content);
      entry.html = holder.innerHTML;
    });
    node.textContent = '\n{"blocks": [\n' + blocks.blocks.map(entry => '  ' + dataJson(entry)).join(',\n') + '\n]}\n';
  }
  /** Takes a removed language's word pairs and "je or u" out of the glossary on #deck of `doc`; kept while a language in `left` shares them (nl and nl-be). */
  function dropGlossaryLanguage(doc, code, left) {
    const deck = doc.getElementById('deck'), base = code.split('-')[0], words = deck.getAttribute('data-glossary');
    if (!words || left.some(other => other.split('-')[0] === base)) return;
    const glossary = glossaryParse(words);
    delete glossary.terms[base];
    delete glossary.register[base];
    const kept = glossaryJson(glossary);
    if (kept) deck.setAttribute('data-glossary', kept); else deck.removeAttribute('data-glossary');
  }
  const editorLanguages = {
    chosen: null,     // the language shown on the canvas: '' (the original) or a code; null until it is first needed
    box: null,        // the content of the Translations window while it is open
    target: '',       // the language the window works on
    filter: 'all',    // the rows the window shows: all, open, missing, machine or outdated (translationReview.FILTERS)
    rowList: [],      // the rows of the window as they are now: { scene, element, kind, id }
    signature: '',    // what the rows were made from (a redraw is needed when it changes)
    TAG_TEST: /<[a-z!/]/i,
    INLINE_TAG_TEST: /<\/?(?:b|i|em|strong|span|a|br|u|s|sup|sub|mark|code|small|abbr|bdi|bdo|cite|data|del|dfn|ins|kbd|q|samp|time|var|wbr)\b[^>]*>/i,   // (a real formatting tag: "x<y" is only words)
    // not texts to translate: drawings, code, the parts a script makes, the counted numbers, the QR codes
    // (a [hidden] text, like the click-step texts of the mindset slide, is a text: it is translated too)
    SKIP: 'svg, style, script, noembed, noframes, noscript, plaintext, iframe, template, [data-no-edit], .count-up, [data-edit-attr], .break-timer time, .qr-code, [data-fx-runtime], .slide-footer, [data-editor-wrap]',

    /* ---- The model's languages ---- */
    /** The language of the slides as written. */
    originalCode() { return (editor.model.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase(); },
    /** The name of the original language. */
    originalName() { return LANGUAGE_NAMES[this.originalCode()] || this.originalCode(); },
    /** The languages of the deck besides the original: [{ code, name }]. */
    list() { return deckLanguages.parse(editor.model.getElementById('deck')).filter(entry => entry.code !== this.originalCode()); },
    /** The name of a language of the deck ('' : the original). */
    nameOf(code) { const entry = this.list().find(item => item.code === code); return entry ? entry.name : code ? (LANGUAGE_NAMES[code] || code) : this.originalName(); },
    /** Writes the list into the model (not an undo step by itself: the caller makes one). */
    writeList(list) {
      const deckElement = editor.model.getElementById('deck');
      if (list.length) deckElement.setAttribute('data-languages', JSON.stringify(list)); else deckElement.removeAttribute('data-languages');
    },
    /** The language shown on the canvas: '' (the original) or a code of the deck. */
    code() {
      if (this.chosen === null) this.chosen = deckLanguages.code || '';
      return this.chosen;
    },
    /** True while the Translations window is open. */
    isOpen() { return !!this.box && !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && this.box.isConnected; },

    /* ---- What can be translated ---- */
    /** True for an element with words of its own and only formatting inside (the texts you can type in). */
    isTextUnit(element) {
      const own = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.nodeValue).join('');
      // (a heading made of formatted parts, like the letters of "IDEA", is one text: its words are in its parts)
      if (!/\p{L}/u.test(own) && !(/^H[1-6]$/.test(element.tagName) && element.children.length && /\p{L}/u.test(element.textContent))) return false;
      return this.inlineOnly(element);
    },
    /** True when everything inside an element is formatting (a bold, a span), so its words and its translation are one text (the rule of the canvas, makeTextsEditable, and of deck.py). */
    inlineOnly(element) { return Array.from(element.children).every(child => INLINE_TAGS.has(child.tagName) && !child.matches('.count-up, [data-edit-attr], [data-no-edit]')); },
    PRODUCT_NAMES: /^(?:power ?point|keynote|google slides|google docs|canva|prezi|microsoft teams|slack|excel|youtube|vimeo|safari|firefox|windows|mac ?os|linux|ios|android|github|whatsapp|linkedin|instagram|facebook|tiktok|spotify|figma|openai|claude)$/i,
    KEY_NAMES: /^(?:(?:ctrl|control|cmd|command|alt|option|shift|esc|escape|tab|enter|return|space|backspace|delete|home|end|f\d{1,2}|[a-z0-9]|[⌘⌥⇧⌃←→↑↓])\s*\+\s*)*(?:ctrl|control|cmd|command|alt|option|shift|esc|escape|tab|enter|return|space|backspace|delete|home|end|f\d{1,2}|[a-z0-9]|[⌘⌥⇧⌃←→↑↓])$/i,
    /** True for words that need no translation: a text in its own language (lang on it or around it), a product name, a key (Ctrl+S) and a short code (EN, CC). */
    keepsWords(element, words) {
      const own = element.closest('[lang], [translate="no"]');
      if (own && own !== editor.model.documentElement) return true;
      const plain = String(words).replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;|[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
      return this.PRODUCT_NAMES.test(plain) || (/[+]/.test(plain) && this.KEY_NAMES.test(plain)) || /^(?!(?:YES|NON|OUI|NEE|NOT|NEW|OFF|ALL|TOP|END|THE|AND|FOR|PAS|UNE|LES|DES|VAN|HET|EEN|OOK|GEEN)$)\p{Lu}{2,3}$/u.test(plain);
    },
    /** Slides brought in from another file: each language they hold translations in joins this deck's list (with the name the other file gave it). */
    bringAlong(scenes, foreignDocument) {
      const used = new Set();
      scenes.forEach(scene => [scene].concat(Array.from(scene.querySelectorAll('*'))).forEach(node => Array.from(node.attributes).forEach(attribute => {
        const found = /^data-tr-(.+)$/.exec(attribute.name);
        if (found && found[1] !== 'orig' && deckLanguages.PATTERN.test(found[1])) used.add(found[1]);
      })));
      const list = this.list(), theirs = deckLanguages.parse(foreignDocument && foreignDocument.getElementById('deck'));
      let added = false;
      used.forEach(code => {
        if (code === this.originalCode() || list.some(entry => entry.code === code)) return;
        const entry = theirs.find(item => item.code === code);
        list.push({ code, name: entry ? entry.name : LANGUAGE_NAMES[code] || code });
        added = true;
      });
      if (added) this.writeList(list);
    },
    /** Change layout…: the translations of a text go with its words to the element that now holds them. */
    carry(from, to) {
      if (!from || !to) return;
      const moved = /^data-tr-(?!orig$)|^data-trans-state$|^data-editor-note|^data-review-ids$|^data-rid$/;   // (its translations, their state, comments and review ids)
      Array.from(to.attributes).filter(attribute => moved.test(attribute.name)).forEach(attribute => to.removeAttribute(attribute.name));   // (its own old ones go: a copied point keeps none of the point it was copied from)
      Array.from(from.attributes).forEach(attribute => { if (moved.test(attribute.name)) to.setAttribute(attribute.name, attribute.value); });
    },
    /** The comments of several texts on one: their words one per line; resolved only when all were; their review ids together. */
    joinNotes(to, sources) {
      const noted = sources.filter(node => node && node.getAttribute('data-editor-note'));
      if (!noted.length) return;
      to.setAttribute('data-editor-note', noted.map(node => node.getAttribute('data-editor-note')).join('\n'));
      if (noted.every(node => node.hasAttribute('data-editor-note-done'))) to.setAttribute('data-editor-note-done', ''); else to.removeAttribute('data-editor-note-done');
      const ids = sources.map(node => node && node.getAttribute('data-review-ids')).filter(Boolean).join(' ');
      if (ids) to.setAttribute('data-review-ids', ids);
    },
    /** Change layout…: several texts become one (their words joined by a space), in every language they are written in, with their comments. */
    join(to, sources, holder) {
      if (!to || !sources.length) return;
      this.carry(sources[0], to);
      const codes = new Set();
      sources.forEach(node => Array.from(node.attributes).forEach(attribute => { const found = /^data-tr-(?!orig$)(.+)$/.exec(attribute.name); if (found && attribute.value) codes.add(found[1]); }));
      codes.forEach(code => { if (sources.every(node => node.getAttribute('data-tr-' + code))) to.setAttribute('data-tr-' + code, sources.map(node => node.getAttribute('data-tr-' + code).trim()).join(' ')); else to.removeAttribute('data-tr-' + code); });   // (a language only when every part is in it: else it shows as still to translate)
      this.joinNotes(to, holder ? [holder, ...sources] : sources);   // (holder: the card or item around the parts, its own comment too)
      to.innerHTML = sources.map(node => node.innerHTML.trim()).join(' ');
    },
    /** Change layout…: words with no place in the new layout join the speaker notes, each as a paragraph, in every language they are written in. */
    addToNotes(notes, sources) {
      // Literal blocks use escaped text in both languages, including older translations stored as raw tags.
      const paragraph = (source, code) => {
        const literal = source.localName === 'xmp';
        const translated = code && (literal ? deckLanguages.translationOf(source, code) : source.getAttribute('data-tr-' + code));
        const words = translated || (literal ? deckLanguages.readUnit(source) : source.innerHTML);
        return '<p>' + words.trim() + '</p>';
      };
      const codes = new Set();
      [notes, ...sources].forEach(node => Array.from(node.attributes).forEach(attribute => { const found = /^data-tr-(?!orig$)(.+)$/.exec(attribute.name); if (found && attribute.value) codes.add(found[1]); }));
      const hasWords = /\S/.test(notes.textContent);
      codes.forEach(code => {   // (words without a translation join as they are: nothing that was translated is lost)
        const before = notes.getAttribute('data-tr-' + code) || (hasWords ? notes.innerHTML : '');
        notes.setAttribute('data-tr-' + code, before + sources.map(source => paragraph(source, code)).join(''));
      });
      notes.insertAdjacentHTML('beforeend', sources.map(source => paragraph(source)).join(''));
    },
    /** True when an element has a translation in any language (it stays in the list even if its words changed). */
    hasTranslations(element) { return Array.from(element.attributes).some(attribute => /^data-tr-(?!orig$)/.test(attribute.name) && attribute.value); },
    /** The translatable parts of a slide in document order, including literal text and chart callouts. */
    unitsOf(scene) {
      const units = [];
      if ((scene.getAttribute('data-title') || '').trim() || this.hasTranslations(scene)) units.push({ element: scene, kind: 'title', label: 'title' });
      const visit = element => {
        if (element.matches('.chart')) {   // (a chart is drawn from its rows: its caption and its row and series names are texts, its numbers (td) are not)
          const caption = element.querySelector(':scope > figcaption');
          if (caption) visit(caption);
          element.querySelectorAll('th').forEach(cell => { if (cell.textContent.trim() || this.hasTranslations(cell)) units.push({ element: cell, kind: 'text', label: 'cell' }); });   // ("T1 2026" can be "Q1 2026")
          element.querySelectorAll('td[data-note]').forEach(cell => units.push({ element: cell, kind: 'note', label: 'note' }));   // (the callouts)
          return;
        }
        if (element.matches(this.SKIP)) return;
        if (element.localName === 'xmp') {
          units.push({ element, kind: 'xmp', label: 'text' });
          return;
        }
        if (element.matches('aside.speaker-notes')) {
          if (/\p{L}/u.test(element.textContent) || this.hasTranslations(element)) units.push({ element, kind: 'notes', label: 'notes' });
          return;
        }
        if (element.tagName === 'IMG') {
          if ((element.getAttribute('alt') || '').trim() || this.hasTranslations(element)) units.push({ element, kind: 'alt', label: 'alt' });
          return;
        }
        if (this.isTextUnit(element) || (this.hasTranslations(element) && (!element.children.length || this.inlineOnly(element)))) {   // (a bold with its own translation and spans inside is one text)
          const tag = element.tagName;
          units.push({ element, kind: 'text', label: /^H[1-6]$/.test(tag) ? 'heading' : tag === 'LI' ? 'point' : tag === 'BUTTON' || tag === 'A' ? 'button' : tag === 'FIGCAPTION' ? 'caption' : tag === 'TD' || tag === 'TH' ? 'cell' : 'text' });
          return;
        }
        Array.from(element.children).forEach(visit);
      };
      Array.from(scene.children).forEach(visit);
      return units;
    },
    /** Every part of every slide as rows, in slide order: { scene, element, kind, label, id, wordless } (id: "slide-name#number";
        wordless: a letter, a number or a symbol, nothing to translate). */
    rows() {
      const rows = [], title = editor.model.querySelector('title'), first = editor.modelScenes()[0];
      if (title && first && (title.textContent.trim() || this.hasTranslations(title))) rows.push({ scene: first, element: title, kind: 'title', label: 'deckTitle', id: 'deck-title' });   // (the deck's title first: the browser tab and Save one language)
      editor.modelScenes().forEach(scene => this.unitsOf(scene).forEach((unit, at) => rows.push(Object.assign({ scene, id: scene.getAttribute('data-name') + '#' + (at + 1), wordless: !aiDeck.worthTranslating(deckLanguages.readUnit(unit.element)) || this.keepsWords(unit.element, deckLanguages.readUnit(unit.element)) }, unit))));
      return rows;
    },
    /** True when a row still needs a translation in `code` (a part without words never does). */
    missing(row, code) { return !row.wordless && deckLanguages.translationOf(row.element, code) === null; },
    /** Round 298: true when a row's translation in `code` is the original's words unchanged (a copy, or a name that stays the same): marked, so it is checked. */
    same(row, code) {
      const value = row.wordless ? null : deckLanguages.translationOf(row.element, code);
      if (row.kind === 'xmp') return value === deckLanguages.readUnit(row.element);
      return value !== null && this.toText(row.kind, value).replace(/\s+/g, ' ').trim() === this.toText(row.kind, deckLanguages.readUnit(row.element)).replace(/\s+/g, ' ').trim();
    },
    /** How many parts are done in `code` (translated, or without words): { done, total }. */
    progress(code, rows) {
      const all = rows || this.rows();
      return { done: all.filter(row => !this.missing(row, code)).length, total: all.length };
    },

    /* ---- Words as the table and the files show them ---- */
    /** A literal (xmp) field a person wrote: stored as typed, without typography or blank-cell and prose comparisons. */
    commitXmp(row, text) {
      if (!row.element.isConnected || !this.target) return;
      if (!this.acceptXmp(text)) {
        const field = this.box && this.box.querySelector('.trans-row[data-row="' + this.rowList.indexOf(row) + '"] textarea');
        if (field) field.dataset.shown = field.value = this.shownTranslation(row) ?? '';
        return;
      }
      const value = this.fromText(row.kind, text);
      if (value === (deckLanguages.translationOf(row.element, this.target) || '')) return;
      editor.nextLabel = ui('editor.historyTranslation');
      try { editor.edit(() => this.store(row.element, this.target, value), { node: row.element }); }
      finally { editor.nextLabel = null; }
    },
    /** The entries of a file read that name a literal (xmp) field, prepared so their text stays as written. */
    markLiterals(data) {
      if (!data) return data;
      const rows = this.box ? this.rowList : this.rows(), literals = rows.filter(row => row.kind === 'xmp');
      if (!literals.length) return data;
      const byId = new Map(rows.map(row => [row.id, row]));
      let refused;
      data.entries.forEach(entry => {
        if (entry.kind && entry.kind !== 'text' && entry.kind !== 'xmp') return;
        const direct = byId.get(entry.id);
        const matches = row => entry.original === undefined || this.sameWords(this.toText(row.kind, deckLanguages.readUnit(row.element)), entry.original);
        const row = direct && (entry.kind !== 'xmp' || direct.kind === 'xmp') && matches(direct) ? direct :
          entry.original !== undefined && literals.find(item => (!entry.slide || item.scene.getAttribute('data-name') === entry.slide) && matches(item));
        if (!row || row.kind !== 'xmp') return;
        entry.kind = 'xmp';   // (older exports listed these fields as ordinary text)
        if (!entry.text) return;
        if (deckLanguages.closesXmp(entry.text)) { refused = entry.text; entry.text = ''; return; }
        // A prepared cell is distinct from an empty string, even when it contains only indentation.
        entry.text = { literal: this.fromText('xmp', entry.text) };
      });
      if (refused) queueMicrotask(() => this.acceptXmp(refused));   // (after the import summary)
      return data;
    },
    /** The words of a part for a person: plain text when it has no formatting, HTML when it has, a line per note for notes. */
    toText(kind, html) {
      if (kind === 'xmp') return deckLanguages.xmpText(html);
      if (kind === 'notes') return this.noteLines(html).join('\n');
      if (kind !== 'text') return html;
      if (this.TAG_TEST.test(html)) return html;
      const box = document.createElement('textarea');
      box.innerHTML = html;
      return box.value;
    },
    /** What is stored for the words a person wrote (the other way round). */
    fromText(kind, text) {
      if (kind === 'xmp' && text?.literal !== undefined) return text;
      const value = String(text).replace(/\r\n?/g, '\n');
      if (kind === 'xmp') return escapeHtml(value);
      if (kind === 'title' || kind === 'alt' || kind === 'note') return value.replace(/[^\S\u00a0\u202f]+/g, ' ').trim();   // (non-breaking spaces stay: French spacing)
      if (kind === 'notes') return this.notesHtml(value);
      const line = value.replace(/\s*\n\s*/g, ' ').trim();
      return this.INLINE_TAG_TEST.test(line) ? this.cleanHtml(line) : escapeHtml(line);
    },
    /** HTML a translation may hold (it comes from a file or a field): formatting and links to http(s), mailto and slides (#name).
        No scripts, frames, pictures, videos, forms, outside files, event attributes or style with url(). */
    cleanHtml(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      box.content.querySelectorAll('script, style, noscript, xmp, noembed, noframes, plaintext, iframe, frame, frameset, object, embed, applet, link, meta, base, form, input, button, textarea, select, svg, math, img, picture, video, audio, source, track, canvas, template').forEach(element => element.remove());
      box.content.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.replace(/[\u0000-\u0020\u007f-\u009f\u00ad\u200b-\u200f\u2028\u2029\ufeff]/g, '');   // (the parser decoded &#9; and the like: what is left is what the browser reads)
        const unsafe = /^on|^data-tr-/.test(name) || /^(src|srcset|poster|background|action|formaction|data|ping|srcdoc|xlink:href)$/.test(name)
          || (name === 'href' && !/^(https?:|mailto:|#)/i.test(value))
          || (name === 'style' && /url\(|image-set\(|src\(|expression|@import|javascript:|\\|\/\*/i.test(value));
        if (unsafe) element.removeAttribute(attribute.name);
      }));
      return box.innerHTML;
    },
    /** The lines of speaker notes written as HTML: "text", or "2: text" for a line that comes on click 2. */
    noteLines(html) { return notesHtmlLines(html); },
    /** Speaker notes as HTML from lines of text (the other way round). */
    notesHtml(text) {
      return noteLinesOf(text).filter(line => line.text.trim()).map(line => '<p' + (line.step ? ' data-note-step="' + line.step + '"' : '') + '>' + escapeHtml(line.text.trim()) + '</p>').join('');
    },
    /** True when the notes lines of `text` are the lines the notes `html` already holds (the same words at the same clicks). */
    sameNotes(html, text) {
      const lines = value => noteLinesOf(String(value).replace(/\r\n?/g, '\n')).filter(line => line.text.trim()).map(line => line.step + ':' + line.text.replace(/\s+/g, ' ').trim()).join('\n');
      return lines(this.toText('notes', html)) === lines(text);
    },
    /** The notes translation `before` with the lines of `text`: as it was when no line changed, else merged into it, so its bold words, links and lists stay. */
    notesValue(before, text) { return before && this.sameNotes(before, text) ? before : notesHtmlMerged(before, String(text).replace(/\r\n?/g, '\n')); },   // (line ends of a CSV from Windows)
    /** True when two texts are the same words (spaces, line breaks and HTML escaping do not count). Characters an XLIFF file cannot hold do not count. */
    sameWords(a, b) { const words = text => String(text).replace(/[^\t\n\x0B\x0C\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/\s+/g, ' ').trim(); return words(a) === words(b); },
    /** True when two pieces of HTML are the same once the browser has written them the same way. */
    sameHtml(a, b) {
      if (a === b) return true;
      const box = document.createElement('template');
      const normal = html => { box.innerHTML = html; return box.innerHTML; };
      return normal(a) === normal(b);
    },
    /** True when two pieces of HTML read the same: non-breaking and normal spaces, runs of spaces and spaces between tags do not count
        (cleanCopy writes normal spaces where a text had &nbsp;). */
    sameShown(a, b) {
      if (b?.literal !== undefined) return a === b.literal;
      const box = document.createElement('template');
      const normal = html => { box.innerHTML = html; return box.innerHTML.replace(/&nbsp;|\u00a0/g, ' ').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim(); };
      return normal(a) === normal(b);
    },
    /** Refuse an end tag before it can reach the model, including one assembled by a replacement. */
    acceptXmp(words) {
      if (!deckLanguages.closesXmp(words)) return true;
      const message = ui('editor.statusShortUnsaved') + '. ' + ui('editor.checkFixRemove') + ' “</xmp”.';
      showToast(message);
      this.say(message);
      return false;
    },
    /** The other slides of the chapter `scene` is in: the neighbours in a row with the same title. */
    chapterOf(scene) {
      const all = editor.modelScenes(), at = all.indexOf(scene), title = deckLanguages.readUnit(scene);
      let first = at, last = at;
      while (first > 0 && deckLanguages.readUnit(all[first - 1]) === title) first--;
      while (at >= 0 && last + 1 < all.length && deckLanguages.readUnit(all[last + 1]) === title) last++;
      return at < 0 ? [] : all.slice(first, last + 1).filter(other => other !== scene);
    },
    /** Writes (or, for no words, removes) a translation on a model element, and its state (translationMarks: the original it belongs to; how 'machine': not checked yet). True when it changed. */
    store(element, code, value, how) {
      if (element.localName === 'xmp' && value) {
        const words = deckLanguages.xmpText(value.literal ?? value);
        if (!this.acceptXmp(words)) return false;
        value = escapeHtml(words);
      }
      const attribute = 'data-tr-' + code, before = element.getAttribute(attribute), state = element.getAttribute(translationMarks.ATTRIBUTE);
      if (!value) { if (before === null) return false; element.removeAttribute(attribute); translationMarks.note(element, code); return true; }
      if (element.localName === 'section' && (before === null || !this.sameWords(before, value))) value = this.chapterOf(element).map(scene => deckLanguages.translationOf(scene, code)).find(words => words !== null && this.sameWords(words, value)) || value;   // (a chapter is the slides with the same title: one that joins it takes the name the others have, also when only its spaces differ)
      if (before !== value) element.setAttribute(attribute, value);
      if (before !== value && how !== 'machine' && !this.sameHtml(value, deckLanguages.readUnit(element))) unmarkTranslated(element);   // (typed or imported words, not a copy of the original)
      translationMarks.note(element, code, how === 'machine');   // (a person typing the same words again has checked them)
      return before !== value || state !== element.getAttribute(translationMarks.ATTRIBUTE);
    },

    /* ---- The canvas, the small pictures and the copies ---- */
    /** True for words that read the same in every language: no letter at all (a year, a number) or a short code in capitals (EN, CC, AI). */
    sameInEveryLanguage(text) {
      const letters = String(text || '').replace(/[^\p{L}]/gu, '');
      return !letters || (letters.length <= 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase());
    },
