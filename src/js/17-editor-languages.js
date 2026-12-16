//@ Section 17: editorLanguages (translations, the Slide tab's fields).
//@ uses: editor, deckLanguages, aiDeck, showToast, LANGUAGE_NAMES, editorCanvas, deck, currentFileName, scenes, NARRATION_LANGUAGE, translationMarks, notesHtmlLines, notesHtmlMerged, speakerNotesOf, ensureSpeakerNotes (from 17-editor-core-editor, 17-editor-core, 17-editor-ai-deck, 04b-languages, 03c-interface, 18-editor-canvas, 02-state, 17-editor-translate-run)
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
  const editorLanguages = {
    chosen: null,     // the language shown on the canvas: '' (the original) or a code; null until it is first needed
    box: null,        // the content of the Translations window while it is open
    target: '',       // the language the window works on
    filter: 'all',    // the rows the window shows: all, open, missing, machine or outdated (translationReview.FILTERS)
    rowList: [],      // the rows of the window as they are now: { scene, element, kind, id }
    signature: '',    // what the rows were made from (a redraw is needed when it changes)
    TAG_TEST: /<[a-z!/]/i,
    INLINE_TAG_TEST: /<\/?(?:b|i|em|strong|span|a|br|u|s|sup|sub|mark|code|small)\b[^>]*>/i,   // (a real formatting tag: "x<y" is only words)
    // not texts to translate: drawings, code, the parts a script makes, the counted numbers, the QR codes
    // (a [hidden] text, like the click-step texts of the mindset slide, is a text: it is translated too)
    SKIP: 'svg, style, script, template, [data-no-edit], .count-up, [data-edit-attr], .break-timer time, .qr-code, [data-fx-runtime], .slide-footer, [data-editor-wrap]',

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
    /** True when everything inside an element is formatting (a bold, a span), so its words and its translation are one text. */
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
      const paragraph = (words) => '<p>' + words.trim() + '</p>';
      const codes = new Set();
      [notes, ...sources].forEach(node => Array.from(node.attributes).forEach(attribute => { const found = /^data-tr-(?!orig$)(.+)$/.exec(attribute.name); if (found && attribute.value) codes.add(found[1]); }));
      const parts = /\S/.test(notes.textContent) ? [notes, ...sources] : sources;   // (empty notes have no words to translate)
      codes.forEach(code => { if (parts.every(node => node.getAttribute('data-tr-' + code))) notes.setAttribute('data-tr-' + code, (notes.getAttribute('data-tr-' + code) || '') + sources.map(source => paragraph(source.getAttribute('data-tr-' + code))).join('')); else notes.removeAttribute('data-tr-' + code); });   // (a language only when every part is in it)
      notes.insertAdjacentHTML('beforeend', sources.map(source => paragraph(source.innerHTML)).join(''));
    },
    /** True when an element has a translation in any language (it stays in the list even if its words changed). */
    hasTranslations(element) { return Array.from(element.attributes).some(attribute => /^data-tr-(?!orig$)/.test(attribute.name) && attribute.value); },
    /** The translatable parts of a slide in document order: [{ element, kind: 'title' | 'text' | 'alt' | 'note' (a chart callout) | 'notes', label }]. */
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
    /** How many parts are done in `code` (translated, or without words): { done, total }. */
    progress(code, rows) {
      const all = rows || this.rows();
      return { done: all.filter(row => !this.missing(row, code)).length, total: all.length };
    },

    /* ---- Words as the table and the files show them ---- */
    /** The words of a part for a person: plain text when it has no formatting, HTML when it has, a line per note for notes. */
    toText(kind, html) {
      if (kind === 'notes') return this.noteLines(html).join('\n');
      if (kind !== 'text') return html;
      if (this.TAG_TEST.test(html)) return html;
      const box = document.createElement('textarea');
      box.innerHTML = html;
      return box.value;
    },
    /** What is stored for the words a person wrote (the other way round). */
    fromText(kind, text) {
      const value = String(text).replace(/\r\n?/g, '\n');
      if (kind === 'title' || kind === 'alt' || kind === 'note') return value.replace(/\s+/g, ' ').trim();
      if (kind === 'notes') return this.notesHtml(value);
      const line = value.replace(/\s*\n\s*/g, ' ').trim();
      return this.INLINE_TAG_TEST.test(line) ? this.cleanHtml(line) : escapeHtml(line);
    },
    /** HTML a translation may hold (it comes from a file or a field): formatting and links to http(s), mailto and slides (#name).
        No scripts, frames, pictures, videos, forms, outside files, event attributes or style with url(). */
    cleanHtml(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      box.content.querySelectorAll('script, style, noscript, iframe, frame, frameset, object, embed, applet, link, meta, base, form, input, button, textarea, select, svg, math, img, picture, video, audio, source, track, canvas, template').forEach(element => element.remove());
      box.content.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => {
        const name = attribute.name.toLowerCase();
        const value = attribute.value.replace(/[\u0000-\u0020\u007f-\u009f\u00ad\u200b-\u200f\u2028\u2029\ufeff]/g, '');   // (the parser decoded &#9; and the like: what is left is what the browser reads)
        const unsafe = /^on/.test(name) || /^(src|srcset|poster|background|action|formaction|data|ping|srcdoc|xlink:href)$/.test(name)
          || (name === 'href' && !/^(https?:|mailto:|#)/i.test(value))
          || (name === 'style' && /url\(|expression|@import|javascript:|\\|\/\*/i.test(value));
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
    /** True when two texts are the same words (spaces, line breaks and HTML escaping do not count). */
    sameWords(a, b) { return String(a).replace(/\s+/g, ' ').trim() === String(b).replace(/\s+/g, ' ').trim(); },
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
      const box = document.createElement('template');
      const normal = html => { box.innerHTML = html; return box.innerHTML.replace(/&nbsp;|\u00a0/g, ' ').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim(); };
      return normal(a) === normal(b);
    },
    /** Writes (or, for no words, removes) a translation on a model element, and its state (translationMarks: the original it belongs to; how 'machine': not checked yet). True when it changed. */
    store(element, code, value, how) {
      const attribute = 'data-tr-' + code, before = element.getAttribute(attribute), state = element.getAttribute(translationMarks.ATTRIBUTE);
      if (!value) { if (before === null) return false; element.removeAttribute(attribute); translationMarks.note(element, code); return true; }
      if (before !== value) element.setAttribute(attribute, value);
      translationMarks.note(element, code, how === 'machine');   // (a person typing the same words again has checked them)
      return before !== value || state !== element.getAttribute(translationMarks.ATTRIBUTE);
    },

    /* ---- The canvas, the small pictures and the copies ---- */
    /** True for words that read the same in every language: no letter at all (a year, a number) or a short code in capitals (EN, CC, AI). */
    sameInEveryLanguage(text) {
      const letters = String(text || '').replace(/[^\p{L}]/gu, '');
      return !letters || (letters.length <= 3 && letters === letters.toUpperCase() && letters !== letters.toLowerCase());
    },
    /** The canvas copy of a slide shows the language chosen: each part keeps its original in data-tr-orig (canvas only). */
    showOnCanvas(scene) {
      const code = this.code();
      if (!code) return;
      this.unitsOf(scene).forEach(({ element, kind }) => {
        if (kind === 'title') return;   // (the slide's title is in the Slide tab, not on the canvas)
        element.setAttribute('data-tr-orig', deckLanguages.readUnit(element));
        const translation = deckLanguages.translationOf(element, code);
        if (translation !== null) deckLanguages.writeUnit(element, translation);
        else if (!this.sameInEveryLanguage(element.matches('img') ? element.getAttribute('alt') : element.textContent)) element.classList.add('is-untranslated');   // (2025, 3.5 %, EN or CC need no translation: no grey mark)
        if (translation !== null && translationMarks.isMachine(element, code)) element.classList.add('is-machine-translated');   // (a faint mark until a person checks it; canvas only)
        // each part says its own language for a screen reader (the translation: its language, the greyed original: the original's); canvas only
        if (!element.hasAttribute('lang')) { element.setAttribute('lang', translation !== null ? code : this.originalCode()); element.setAttribute('data-tr-marked', ''); }
      });
    },
    /** cleanCopy: what was typed in the language shown becomes data-tr-<code>; the words as written come back. */
    restoreFromCanvas(copy) {
      const code = this.code();
      const within = selector => (copy.matches && copy.matches(selector) ? [copy] : []).concat(Array.from(copy.querySelectorAll(selector)));   // (a copied element itself too)
      within('.is-untranslated, .is-machine-translated').forEach(element => { element.classList.remove('is-untranslated', 'is-machine-translated'); if (!element.getAttribute('class')) element.removeAttribute('class'); });
      within('[data-tr-orig]').forEach(element => {
        const original = element.getAttribute('data-tr-orig');
        element.removeAttribute('data-tr-orig');
        if (element.hasAttribute('data-tr-marked')) { element.removeAttribute('data-tr-marked'); element.removeAttribute('lang'); }   // (the canvas-only language mark)
        if (!code) return;
        const shown = deckLanguages.readUnit(element), before = deckLanguages.translationOf(element, code);
        const plain = element.matches('img, td[data-note]'), asBefore = plain ? shown.replace(/[\s\u00a0]+/g, ' ').trim() === (before !== null ? before : original).replace(/[\s\u00a0]+/g, ' ').trim() : this.sameShown(shown, before !== null ? before : original);
        if (!asBefore) {
          const words = plain ? shown.trim() : this.textOnly(shown) ? shown.trim() : '';
          if (words) element.setAttribute('data-tr-' + code, words); else element.removeAttribute('data-tr-' + code);
        }
        deckLanguages.writeUnit(element, original);
        if (!asBefore) translationMarks.note(element, code);   // (typed by a person: checked, and made from the original as it is now)
      });
    },
    /** True when the HTML has any words (a text emptied on the canvas has none: its translation goes). */
    textOnly(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      return box.content.textContent.trim().length > 0 || !!box.content.querySelector('img');
    },
    /** A small picture or a copy (pictures, reading version, PDF) of a model slide: the language shown (no marks). */
    showInCopy(copy) {
      const code = this.code();
      if (code) deckLanguages.showIn(copy, code);
    },
    /** A model slide with the language shown written into it (a copy, for the reading version); the slide itself when it is the original. */
    bakedScene(scene) {
      const code = this.code();
      if (!code) return scene;
      const copy = scene.cloneNode(true);
      deckLanguages.showIn(copy, code, true);   // (each translated part keeps its language mark for the reading version)
      return copy;
    },
    /** A copy of the document with one language written into its slides and every other language (and the list) taken out. */
    bake(copy, code) {
      const original = (copy.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase();
      const shown = !!code && code !== original, title = copy.querySelector('title');
      if (shown && title) {   // the deck's title: its translation, else the translated first heading
        const heading = copy.getElementById('stage').querySelector('section.scene h1, section.scene h2'), translated = heading && deckLanguages.translationOf(heading, code), words = document.createElement('template');
        words.innerHTML = translated ? translated.replace(/<br\s*\/?>/gi, ' ') : '';
        const named = deckLanguages.translationOf(title, code), first = words.content.textContent.replace(/\s+/g, ' ').trim();
        title.textContent = (/^(?:Presentation|Presentatie|Pr[ée]sentation|Präsentation|Presentación)$/i.test((named || '').trim()) && first ? first : named) || first || title.textContent;   // (round 262: the default title "Presentatie" gives way to the first heading, as the editor's own title does)
      }
      if (shown) {   // a text with no translation stays in the original language: it says so (lang), so a screen reader does not read it in the new language
        copy.getElementById('stage').querySelectorAll('section.scene').forEach(scene => this.unitsOf(scene).forEach(({ element, kind }) => {
          if (kind !== 'title' && !element.hasAttribute('lang') && deckLanguages.translationOf(element, code) === null && /\p{L}{3}/u.test(element.textContent)) element.setAttribute('lang', original);   // (round 269: numbers, units and codes such as "35 s", "2021" or "EN" have no language to mark)
        }));
        deckLanguages.showIn(copy.getElementById('stage'), code);
        deckLanguages.showNarration(copy.getElementById('stage'), code, original);   // (this language's narration, else the original's, marked)
      }
      copy.getElementById('stage').querySelectorAll('[data-cues]').forEach(scene => scene.setAttribute('data-cues', productionCues.bake(scene.getAttribute('data-cues'), shown ? code : '')));   // (the cues in this language first, the other languages' parts out)
      const strip = root => root.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => { if (/^data-tr-|^data-trans-state$/.test(attribute.name) || NARRATION_LANGUAGE.test(attribute.name)) element.removeAttribute(attribute.name); }));
      strip(copy);
      // the layouts of + New slide (<template>) and the masters of the reusable blocks (JSON) carry translations too: written in, then taken out
      copy.querySelectorAll('template').forEach(template => { if (shown) deckLanguages.showIn(template.content, code); strip(template.content); });
      bakeBlockMasters(copy, code, shown);
      const tablesNode = copy.getElementById('deckTables');
      if (tablesNode && tablesNode.textContent.includes('data-tr-')) tablesNode.textContent = tablesNode.textContent.replace(/\s?data-tr-[a-z0-9-]+=\\"(?:[^"\\]|\\[^"])*\\"/gi, '');
      copy.getElementById('deck').removeAttribute('data-languages');
      copy.documentElement.setAttribute('lang', code || original);
    },

    /* ---- The slide's title and notes (Slide tab), in the language shown ---- */
    titleOf(scene, code = this.code()) {
      const translation = code ? deckLanguages.translationOf(scene, code) : null;
      return translation !== null ? translation : (scene.getAttribute('data-title') || '');
    },
    /** The slide list's caption: the slide's own heading in the language the canvas shows (or `code`: '' the original), else its title there, else its name. */
    headingOf(scene, code = this.code()) {
      const heading = slideHeadingOf(scene, code);
      if (heading !== titleOf(scene)) return heading;
      return this.firstTextOf(scene) || this.titleOf(scene, code) || scene.getAttribute('data-name');   // (a slide without a heading of its own: its first words, not the chapter's name, so two slides of a chapter differ)
    },
    /** The first words of a slide that has no heading (a line of text, not its notes, charts or run-time parts), cut at 60 characters; '' when it has none. */
    firstTextOf(scene) {
      if (Array.from(scene.querySelectorAll('h1, h2')).some(element => !element.closest('.speaker-notes, .chart, table, nav, button, [data-fx-runtime], [hidden]'))) return '';
      const line = Array.from(scene.querySelectorAll('p, li, b, h3, blockquote, .eyebrow, small')).find(element => !element.closest('.speaker-notes, .chart, table, nav, [data-fx-runtime], [hidden]') && element.textContent.trim());
      const words = line ? line.textContent.replace(/\s+/g, ' ').trim() : '';
      return words.length > 60 ? words.slice(0, 58).trim() + '…' : words;
    },
    /** The Slide tab's title field: the original, or the translation in another language. */
    writeTitle(scene, value) {
      const code = this.code();
      if (!code) { scene.setAttribute('data-title', value); return; }
      this.store(scene, code, String(value).trim());
    },
    /** The lines of the speaker notes of a slide in the language shown. A canvas slide already shows it. */
    notesTextOf(notes) {
      const code = this.code();
      const translation = code && !notes.hasAttribute('data-tr-orig') ? deckLanguages.translationOf(notes, code) : null;
      return translation !== null ? this.noteLines(translation) : null;
    },
    /** The notes typed in the Slide tab, for a model slide in another language: kept as its translation. True when it was handled. */
    writeNotes(scene, text) {
      const code = this.code();
      if (!code || scene.ownerDocument !== editor.model) return false;
      const notes = speakerNotesOf(scene), translation = notes ? deckLanguages.translationOf(notes, code) : null;
      const html = notesHtmlMerged(translation, text);   // (round 252: the lines typed merged into the translation, so its headings, quotes and lists keep their words)
      if (!notes && !html) return true;
      this.store(ensureSpeakerNotes(scene), code, html);
      return true;
    },

    /* ---- The switcher in the top bar ---- */
    /** The switcher's choices: [value, name] ('' the original; '@translations' and '@add' open the window, '@original' sets the language of the slides). */
    choices() {
      return [['', ui('editor.langOriginal', { name: this.originalName() })], ...this.list().map(entry => [entry.code, entry.name]),
        ['@translations', ui('editor.langTranslations')], ['@add', ui('editor.langAdd')], ['@original', ui('editor.langSetOriginal')]];
    },
    /** The short code in the chip beside a language's name ("en", "pt-BR": EN, PT). */
    chipOf(code) { return (code || this.originalCode()).split('-')[0].toUpperCase().slice(0, 3); },
    /** A choice of the switcher: a language, or one of the two windows. */
    choose(value) {
      if (value === '@translations') this.openWindow();
      else if (value === '@add') this.openWindow(true);
      else if (value === '@original') this.openOriginalWindow();
      else this.use(value);
    },
    /** The switcher's menu under its button: a row a language (its chip, its name, the one shown marked), then the two windows. */
    openMenu(button) {
      const row = ([value, name]) => '<button role="menuitem" data-action="pick-language" data-value="' + escapeHtml(value) + '"' + (value === this.code() ? ' aria-current="true"' : '') + '>' +
        '<i class="lang-chip" aria-hidden="true">' + (value.startsWith('@') ? uiIcon(value === '@add' ? 'plus' : 'globe') : escapeHtml(this.chipOf(value))) + '</i>' + '<span>' + escapeHtml(name) + '</span></button>';
      const choices = this.choices(), windows = choices.slice(-3);
      editorLayers.openList(button, 'editor-lang-menu', choices.slice(0, -3).map(row).join('') + '<hr>' + windows.map(row).join('') + '<p class="editor-lang-menu-note">' + escapeHtml(ui('editor.langMenuUi')) + '</p>');   // (the editor is English by design: said here, where the slides' language is picked)
    },
    /** The switcher button shows the language being edited; the note over the canvas names it too. */
    renderBar() {
      const bar = editor.element && editor.element.querySelector('.editor-lang-button');
      if (!bar) return;
      const list = this.list();
      if (this.code() && !list.some(entry => entry.code === this.code())) this.chosen = '';   // (an undo took the language away)
      if (this.target && !list.some(entry => entry.code === this.target)) this.target = '';
      const name = this.code() ? this.nameOf(this.code()) : ui('editor.langOriginal', { name: this.originalName() });
      bar.querySelector('.lang-chip').textContent = this.chipOf(this.code());
      bar.querySelector('.lang-name').textContent = this.code() ? name : this.originalName();   // (short in the bar: "(original)" is in the tooltip)
      bar.setAttribute('aria-label', (bar.querySelector('.lang-chip').textContent + ' ' + bar.querySelector('.lang-name').textContent).trim() + ', ' + ui('editor.langSwitchLabel'));   // (the words on the button first: label in name)
      bar.title = name + ' · ' + ui('editor.langSwitchTooltip');
      const canvas = editor.element.querySelector('.editor-canvas');
      let note = editor.element.querySelector('.editor-lang-note');
      if (!note) { note = document.createElement('p'); note.className = 'editor-lang-note'; note.setAttribute('role', 'status'); }
      const host = editorForm.on && editorForm.element ? editorForm.element : canvas;   // (the form view covers the canvas: the note goes on top of the form)
      if (note.parentElement !== host) host.prepend(note);
      note.hidden = !this.code();
      note.textContent = this.code() ? ui('editor.langNote', { name: this.nameOf(this.code()) }) : '';
      note.title = note.textContent;   // (one line on the slide's edge; the whole text on hover)
      if (this.isOpen()) this.refresh();
    },
