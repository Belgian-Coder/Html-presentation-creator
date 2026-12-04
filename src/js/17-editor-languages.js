//@ Section 17: editorLanguages (translations, switcher, CSV and XLIFF, save one language).
//@ uses: editor, deckLanguages, showToast, LANGUAGE_NAMES, editorCanvas, deck, currentFileName, scenes (from 17-editor-core, 04b-languages, 03-helpers, 18-editor-canvas, 02-state, 19c-tables-blocks)
//@ where: editor-only
  /* ---- Languages of the slides (Round 25A; the page's side is deckLanguages, section 4b) ----
     The editor's model always holds every language in its stored form: the text as written, and each translation on its
     element as data-tr-<code>. The language switcher in the top bar picks what the canvas, the slide list, the Slide tab's
     title and notes, the reading version and the pictures show. On the canvas (showOnCanvas) each text that can be translated
     keeps its original in data-tr-orig and shows its translation; a text without one shows the original, greyed. Typing
     changes only the language shown: cleanCopy (restoreFromCanvas) turns what was typed into data-tr-<code> again and puts
     the original back, so writeBack and the undo steps only ever see the stored form. Translations… is the table of all
     texts (original | translation) with progress, CSV / XLIFF export and import (one undo step) and Copy original. */
  const editorLanguages = {
    chosen: null,     // the language shown on the canvas: '' (the original) or a code; null until it is first needed
    box: null,        // the content of the Translations window while it is open
    target: '',       // the language the window works on
    onlyMissing: false,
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
    originalName() { return LANGUAGE_NAMES[this.originalCode()] || this.originalCode(); },
    /** The languages of the deck besides the original: [{ code, name }]. */
    list() { return deckLanguages.parse(editor.model.getElementById('deck')).filter(entry => entry.code !== this.originalCode()); },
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
    isOpen() { return !!this.box && !!editor.element && !editor.element.querySelector('.editor-dialog').hidden && this.box.isConnected; },

    /* ---- What can be translated ---- */
    /** True for an element with words of its own and only formatting inside (the texts you can type in). */
    isTextUnit(element) {
      const own = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.nodeValue).join('');
      // (a heading made of formatted parts, like the letters of "IDEA", is one text: its words are in its parts)
      if (!/\p{L}/u.test(own) && !(/^H[1-6]$/.test(element.tagName) && element.children.length && /\p{L}/u.test(element.textContent))) return false;
      return Array.from(element.children).every(child => INLINE_TAGS.has(child.tagName) && !child.matches('.count-up, [data-edit-attr], [data-no-edit]'));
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
      const moved = /^data-tr-(?!orig$)|^data-editor-note|^data-review-ids$|^data-rid$/;   // (its translations, comments and review ids)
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
    /** The translatable parts of a slide in document order: [{ element, kind: 'title' | 'text' | 'alt' | 'notes', label }]. */
    unitsOf(scene) {
      const units = [];
      if ((scene.getAttribute('data-title') || '').trim() || this.hasTranslations(scene)) units.push({ element: scene, kind: 'title', label: 'title' });
      const visit = element => {
        if (element.matches('.chart')) {   // (a chart is drawn from its rows: only its caption is a text)
          const caption = element.querySelector(':scope > figcaption');
          if (caption) visit(caption);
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
        if (this.isTextUnit(element) || (this.hasTranslations(element) && !element.children.length)) {
          const tag = element.tagName;
          units.push({ element, kind: 'text', label: /^H[1-6]$/.test(tag) ? 'heading' : tag === 'LI' ? 'point' : tag === 'BUTTON' || tag === 'A' ? 'button' : tag === 'FIGCAPTION' ? 'caption' : tag === 'TD' || tag === 'TH' ? 'cell' : 'text' });
          return;
        }
        Array.from(element.children).forEach(visit);
      };
      Array.from(scene.children).forEach(visit);
      return units;
    },
    /** Every part of every slide as rows, in slide order: { scene, element, kind, label, id } (id: "slide-name#number"). */
    rows() {
      const rows = [];
      editor.modelScenes().forEach(scene => this.unitsOf(scene).forEach((unit, at) => rows.push(Object.assign({ scene, id: scene.getAttribute('data-name') + '#' + (at + 1) }, unit))));
      return rows;
    },
    /** How many parts have a translation in `code`: { done, total }. */
    progress(code, rows) {
      const all = rows || this.rows();
      return { done: all.filter(row => deckLanguages.translationOf(row.element, code) !== null).length, total: all.length };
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
      if (kind === 'title' || kind === 'alt') return value.replace(/\s+/g, ' ').trim();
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
    noteLines(html) {
      const box = document.createElement('template');
      box.innerHTML = html;
      const lines = Array.from(box.content.querySelectorAll('p, li'));
      if (!lines.length) return box.content.textContent.trim() ? [box.content.textContent.trim()] : [];
      return lines.map(line => (line.hasAttribute('data-note-step') ? line.getAttribute('data-note-step') + ': ' : '') + line.textContent.trim());
    },
    /** Speaker notes as HTML from lines of text (the other way round). */
    notesHtml(text) {
      return String(text).split('\n').map(line => line.trim()).filter(Boolean).map(line => {
        const step = line.match(/^(\d+):\s*(.*)$/);
        return '<p' + (step ? ' data-note-step="' + step[1] + '"' : '') + '>' + escapeHtml(step ? step[2] : line) + '</p>';
      }).join('');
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
    /** Writes (or, for no words, removes) a translation on a model element. True when it changed. */
    store(element, code, value) {
      const attribute = 'data-tr-' + code, before = element.getAttribute(attribute);
      if (!value) { if (before === null) return false; element.removeAttribute(attribute); return true; }
      if (before === value) return false;
      element.setAttribute(attribute, value);
      return true;
    },

    /* ---- The canvas, the small pictures and the copies ---- */
    /** The canvas copy of a slide shows the language chosen: each part keeps its original in data-tr-orig (canvas only). */
    showOnCanvas(scene) {
      const code = this.code();
      if (!code) return;
      this.unitsOf(scene).forEach(({ element, kind }) => {
        if (kind === 'title') return;   // (the slide's title is in the Slide tab, not on the canvas)
        element.setAttribute('data-tr-orig', deckLanguages.readUnit(element));
        const translation = deckLanguages.translationOf(element, code);
        if (translation !== null) deckLanguages.writeUnit(element, translation);
        else element.classList.add('is-untranslated');
        // each part says its own language for a screen reader (the translation: its language, the greyed original: the original's); canvas only
        if (!element.hasAttribute('lang')) { element.setAttribute('lang', translation !== null ? code : this.originalCode()); element.setAttribute('data-tr-marked', ''); }
      });
    },
    /** cleanCopy: what was typed in the language shown becomes data-tr-<code>; the words as written come back. */
    restoreFromCanvas(copy) {
      const code = this.code();
      const within = selector => (copy.matches && copy.matches(selector) ? [copy] : []).concat(Array.from(copy.querySelectorAll(selector)));   // (a copied element itself too)
      within('.is-untranslated').forEach(element => { element.classList.remove('is-untranslated'); if (!element.getAttribute('class')) element.removeAttribute('class'); });
      within('[data-tr-orig]').forEach(element => {
        const original = element.getAttribute('data-tr-orig');
        element.removeAttribute('data-tr-orig');
        if (element.hasAttribute('data-tr-marked')) { element.removeAttribute('data-tr-marked'); element.removeAttribute('lang'); }   // (the canvas-only language mark)
        if (!code) return;
        const shown = deckLanguages.readUnit(element), before = deckLanguages.translationOf(element, code);
        const asBefore = element.tagName === 'IMG' ? shown.replace(/[\s\u00a0]+/g, ' ').trim() === (before !== null ? before : original).replace(/[\s\u00a0]+/g, ' ').trim() : this.sameShown(shown, before !== null ? before : original);
        if (!asBefore) {
          const words = element.tagName === 'IMG' ? shown.trim() : this.textOnly(shown) ? shown.trim() : '';
          if (words) element.setAttribute('data-tr-' + code, words); else element.removeAttribute('data-tr-' + code);
        }
        deckLanguages.writeUnit(element, original);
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
      deckLanguages.showIn(copy, code, true);   // (each translated part keeps its language mark for the reading version, round 26B)
      return copy;
    },
    /** A copy of the document with one language written into its slides and every other language (and the list) taken out. */
    bake(copy, code) {
      const original = (copy.documentElement.getAttribute('lang') || deckLanguages.originalCode).toLowerCase();
      const shown = !!code && code !== original;
      if (shown) {   // a text with no translation stays in the original language: it says so (lang), so a screen reader does not read it in the new language (round 31B)
        copy.getElementById('stage').querySelectorAll('section.scene').forEach(scene => this.unitsOf(scene).forEach(({ element, kind }) => {
          if (kind !== 'title' && !element.hasAttribute('lang') && deckLanguages.translationOf(element, code) === null) element.setAttribute('lang', original);
        }));
        deckLanguages.showIn(copy.getElementById('stage'), code);
      }
      const strip = root => root.querySelectorAll('*').forEach(element => Array.from(element.attributes).forEach(attribute => { if (/^data-tr-/.test(attribute.name)) element.removeAttribute(attribute.name); }));
      strip(copy);
      // the layouts of + Slide (<template>) and the masters of the reusable blocks (JSON) carry translations too: written in, then taken out
      copy.querySelectorAll('template').forEach(template => { if (shown) deckLanguages.showIn(template.content, code); strip(template.content); });
      const blocksNode = copy.getElementById('deckBlocks'), blocks = blocksNode && parseJsonOr(blocksNode.textContent, null);
      if (blocks && Array.isArray(blocks.blocks) && blocks.blocks.some(entry => entry && typeof entry.html === 'string' && entry.html.includes('data-tr-'))) {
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
      const tablesNode = copy.getElementById('deckTables');
      if (tablesNode && tablesNode.textContent.includes('data-tr-')) tablesNode.textContent = tablesNode.textContent.replace(/\s?data-tr-[a-z0-9-]+=\\"(?:[^"\\]|\\[^"])*\\"/gi, '');
      copy.getElementById('deck').removeAttribute('data-languages');
      copy.documentElement.setAttribute('lang', code || original);
    },

    /* ---- The slide's title and notes (Slide tab), in the language shown ---- */
    titleOf(scene) {
      const code = this.code(), translation = code ? deckLanguages.translationOf(scene, code) : null;
      return translation !== null ? translation : (scene.getAttribute('data-title') || '');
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
      let notes = scene.querySelector(':scope > .speaker-notes');
      const html = this.notesHtml(text);
      if (!notes) {
        if (!html) return true;
        notes = editor.model.createElement('aside');
        notes.className = 'speaker-notes';
        scene.append(editor.model.createTextNode('  '), notes, editor.model.createTextNode('\n    '));
      }
      this.store(notes, code, html);
      return true;
    },

    /* ---- The switcher in the top bar ---- */
    /** The switcher's choices: [value, name] ('' the original; '@translations' and '@add' open the window). */
    choices() {
      return [['', ui('editor.langOriginal', { name: this.originalName() })], ...this.list().map(entry => [entry.code, entry.name]),
        ['@translations', ui('editor.langTranslations')], ['@add', ui('editor.langAdd')]];
    },
    /** The short code in the chip beside a language's name ("en", "pt-BR": EN, PT). */
    chipOf(code) { return (code || this.originalCode()).split('-')[0].toUpperCase().slice(0, 3); },
    /** A choice of the switcher: a language, or one of the two windows. */
    choose(value) {
      if (value === '@translations') this.openWindow();
      else if (value === '@add') this.openWindow(true);
      else this.use(value);
    },
    /** The switcher's menu under its button: a row a language (its chip, its name, the one shown marked), then the two windows. */
    openMenu(button) {
      const row = ([value, name]) => '<button role="menuitem" data-action="pick-language" data-value="' + escapeHtml(value) + '"' + (value === this.code() ? ' aria-current="true"' : '') + '>' +
        '<i class="lang-chip" aria-hidden="true">' + (value.startsWith('@') ? uiIcon(value === '@add' ? 'plus' : 'globe') : escapeHtml(this.chipOf(value))) + '</i>' + '<span>' + escapeHtml(name) + '</span></button>';
      const choices = this.choices(), windows = choices.slice(-2);
      editorLayers.openList(button, 'editor-lang-menu', choices.slice(0, -2).map(row).join('') + '<hr>' + windows.map(row).join(''));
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
      bar.querySelector('.lang-name').textContent = name;
      bar.setAttribute('aria-label', ui('editor.langSwitchLabel') + ': ' + name);
      const canvas = editor.element.querySelector('.editor-canvas');
      let note = editor.element.querySelector('.editor-lang-note');
      if (!note) { note = document.createElement('p'); note.className = 'editor-lang-note'; note.setAttribute('role', 'status'); }
      const host = editorForm.on && editorForm.element ? editorForm.element : canvas;   // (the form view covers the canvas: the note goes on top of the form)
      if (note.parentElement !== host) host.prepend(note);
      note.hidden = !this.code();
      note.textContent = this.code() ? ui('editor.langNote', { name: this.nameOf(this.code()) }) : '';
      if (this.isOpen()) this.refresh();
    },
    /** Shows a language ('' the original) on the canvas, the slide list and the Slide tab. Not an undo step, not a change. */
    use(code) {
      const wanted = code && this.list().some(entry => entry.code === code) ? code : '';
      if (wanted === this.code()) return;
      editorCanvas.finishTyping();
      this.chosen = wanted;
      editor.listPictures = null;   // (the small pictures of the slide list show the new language)
      editor.renderAll();
    },
    /** Show the next language, and the original after the last one (a command). */
    next() {
      const codes = [''].concat(this.list().map(entry => entry.code));
      if (codes.length < 2) { this.openWindow(true); return; }
      this.use(codes[(codes.indexOf(this.code()) + 1) % codes.length]);
    },

    /* ---- Languages: add and remove ---- */
    addLanguage(codeText, nameText) {
      let code = String(codeText).trim().toLowerCase().replace(/_/g, '-');
      if (!deckLanguages.PATTERN.test(code)) {   // a name typed ("German", "Deutsch"): its code
        const english = window.Intl && Intl.DisplayNames ? new Intl.DisplayNames(['en'], { type: 'language' }) : null;
        code = Object.keys(LANGUAGE_NAMES).find(known => LANGUAGE_NAMES[known].toLowerCase() === code || (english && (english.of(known) || '').toLowerCase() === code)) || code;
      }
      if (!deckLanguages.PATTERN.test(code)) { showToast(ui('editor.langBadCode')); return false; }
      if (code === this.originalCode() || this.list().some(entry => entry.code === code)) { showToast(ui('editor.langExists')); return false; }
      const name = String(nameText || '').replace(/\s+/g, ' ').trim().slice(0, 40) || LANGUAGE_NAMES[code] || code;
      editorCanvas.finishTyping();
      this.chosen = code;   // (the new language is on the canvas, every text greyed, ready to type over)
      this.target = code;
      editor.listPictures = null;
      editor.nextLabel = ui('editor.historyLangAdd', { name });
      try { editor.edit(() => this.writeList(this.list().concat([{ code, name }]))); } finally { editor.nextLabel = null; }
      if (!this.isOpen()) showToast(ui('editor.langAdded', { name }));   // (the Translations window shows the new language itself)
      return true;
    },
    removeLanguage(code) {
      const entry = this.list().find(item => item.code === code);
      if (!entry || !askToConfirm(ui('editor.transRemoveAsk', { name: entry.name }))) return;
      editorCanvas.finishTyping();
      if (this.code() === code) this.chosen = '';
      editor.listPictures = null;
      editor.nextLabel = ui('editor.historyLangRemove', { name: entry.name });
      try {
        editor.edit(() => {
          this.writeList(this.list().filter(item => item.code !== code));
          editor.model.querySelectorAll('[data-tr-' + code + ']').forEach(element => { element.removeAttribute('data-tr-' + code); editor.changedNodes.add(element.closest('section.scene') || element); });
        });
      } finally { editor.nextLabel = null; }
    },

    /* ---- Check my slides ---- */
    /** One quiet finding for the check: the languages with texts not translated yet. */
    findings() {
      const list = this.list();
      if (!list.length) return [];
      const rows = this.rows(), parts = [];
      let missing = 0;
      list.forEach(entry => {
        const progress = this.progress(entry.code, rows);
        if (progress.done >= progress.total) return;
        missing += progress.total - progress.done;
        const slides = Array.from(new Set(rows.filter(row => deckLanguages.translationOf(row.element, entry.code) === null).map(row => (row.scene.getAttribute('data-title') || '').trim() || row.scene.getAttribute('data-name'))));
        parts.push(ui('editor.checkTranslationLine', { name: entry.name, count: progress.total - progress.done, total: progress.total, slides: slides.slice(0, 3).join(', ') + (slides.length > 3 ? ', …' : '') }));
      });
      return missing ? [[null, null, ui('editor.checkTranslations', { list: parts.join('; ') }), [], 'translation', missing]] : [];
    },

    /* ---- The Translations window ---- */
    /** Opens the window (adding: with the new language's fields open). */
    openWindow(adding) {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.transTitle'), { done: true, icon: 'globe' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="trans"><p class="editor-note trans-intro"></p>' +
        '<div class="trans-bar"><ul class="trans-progress"></ul>' +
          '<button type="button" data-trans="add"></button><button type="button" data-trans="remove"></button>' +
          '<label class="editor-check trans-only"><input type="checkbox" data-trans="missing"><span data-t="only"></span></label></div>' +
        '<div class="trans-add" hidden><label class="trans-pick"><span data-t="code"></span><input type="text" class="trans-code" list="transLanguageCodes" maxlength="12" autocomplete="off" spellcheck="false"></label>' +
          '<label class="trans-pick"><span data-t="name"></span><input type="text" class="trans-name" maxlength="40" autocomplete="off"></label>' +
          '<button type="button" class="is-primary" data-trans="add-ok"></button><button type="button" data-trans="add-cancel"></button>' +
          '<datalist id="transLanguageCodes"></datalist></div>' +
        '<div class="trans-head" aria-hidden="true"><span></span><b data-t="original"></b><b data-t="translation"></b><span></span></div>' +
        '<div class="trans-table"></div>' +
        '<div class="editor-buttons trans-buttons"><button type="button" data-trans="copy-empty"></button><button type="button" data-trans="csv"></button>' +
          '<button type="button" data-trans="xliff"></button><button type="button" data-trans="import"></button></div>' +
        '<p class="editor-note trans-status" role="status" aria-live="polite"></p></div>';
      const box = this.box = grid.querySelector('.trans');
      const say = (name, key) => box.querySelectorAll('[data-t="' + name + '"]').forEach(element => { element.textContent = ui(key); });
      box.querySelector('.trans-intro').textContent = ui('editor.transIntro');
      box.querySelector('.trans-progress').setAttribute('aria-label', ui('editor.transLanguage'));
      say('only', 'editor.transOnlyMissing'); say('code', 'editor.transAddCode'); say('name', 'editor.transAddName');
      say('original', 'editor.transOriginal'); say('translation', 'editor.transTranslation');
      [['add', 'editor.transAddBtn'], ['remove', 'editor.transRemove'], ['add-ok', 'editor.transAddOk'], ['add-cancel', 'editor.cancel'], ['copy-empty', 'editor.transCopyEmpty'], ['csv', 'editor.transExportCsv'],
        ['xliff', 'editor.transExportXliff'], ['import', 'editor.transImport']].forEach(([name, key]) => { box.querySelector('[data-trans="' + name + '"]').textContent = ui(key); });
      const codes = box.querySelector('#transLanguageCodes');
      Object.keys(LANGUAGE_NAMES).forEach(code => codes.appendChild(new Option(LANGUAGE_NAMES[code], code)));
      box.querySelector('.trans-code').addEventListener('input', event => {   // (a known code fills in its name)
        const known = LANGUAGE_NAMES[event.target.value.trim().toLowerCase()], name = box.querySelector('.trans-name');
        if (known && (!name.value || name.dataset.auto === '1')) { name.value = known; name.dataset.auto = '1'; }
      });
      box.querySelector('.trans-name').addEventListener('input', event => { event.target.dataset.auto = '0'; });
      box.addEventListener('click', event => this.onClick(event));
      box.addEventListener('change', event => this.onChange(event));
      box.addEventListener('keydown', event => {
        if (event.key === 'Enter' && event.target.matches('.trans-code, .trans-name')) { event.preventDefault(); this.onClick({ target: box.querySelector('[data-trans="add-ok"]') }); }
      });
      new MutationObserver((records, observer) => { if (dialog.hidden) { observer.disconnect(); this.box = null; } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      this.target = this.code() || this.target || '';
      this.signature = '';
      this.render();
      if (adding || !this.list().length) { box.querySelector('.trans-add').hidden = false; box.querySelector('.trans-code').focus(); }
    },
    /** Draws the window: the language list, the progress and the table. */
    render() {
      const box = this.box;
      if (!box) return;
      const list = this.list();
      if (!list.some(entry => entry.code === this.target)) this.target = list.length ? list[0].code : '';
      ['remove', 'csv', 'xliff', 'import', 'copy-empty'].forEach(name => { box.querySelector('[data-trans="' + name + '"]').disabled = !this.target; });
      box.querySelectorAll('.trans-head, .trans-buttons, .trans-only, [data-trans="remove"]').forEach(element => { element.hidden = !list.length; });   // (one language: nothing to translate yet)
      const rows = this.rowList = this.rows();
      this.signature = this.signatureOf(rows, list);
      const table = box.querySelector('.trans-table');
      table.replaceChildren();
      if (!this.target) {
        table.innerHTML = emptyState('globe', 'editor.transNoneTitle', 'editor.transNone');
        this.renderProgress(rows);
        this.say('');
        return;
      }
      let slide = null, section = null;
      rows.forEach((row, index) => {
        if (row.scene !== slide) {
          slide = row.scene;
          section = document.createElement('section');
          section.className = 'trans-slide';
          const heading = document.createElement('h4');
          heading.textContent = (editor.modelScenes().indexOf(slide) + 1) + '. ' + ((slide.getAttribute('data-title') || '').trim() || slide.getAttribute('data-name'));
          section.appendChild(heading);
          table.appendChild(section);
        }
        const line = document.createElement('div');
        line.className = 'trans-row';
        line.dataset.row = String(index);
        line.innerHTML = '<span class="trans-kind"><span></span><i class="trans-chip"></i><i class="trans-chip trans-warn" hidden></i></span><div class="trans-original"></div><textarea rows="2" spellcheck="true"></textarea><button type="button" data-trans="copy"></button>';
        line.querySelector('.trans-kind span').textContent = ui('editor.transKind_' + row.label);
        line.querySelector('[data-trans="copy"]').textContent = ui('editor.transCopy');
        line.querySelector('[data-trans="copy"]').title = ui('editor.transCopyTip');
        line.querySelector('textarea').setAttribute('aria-label', ui('editor.transRowLabel', { number: index + 1 }));
        section.appendChild(line);
        this.fillRow(line, row);
      });
      this.renderProgress(rows);
      this.filterRows();
    },
    /** A short text of what the rows are made from: a change of it needs a new table. */
    signatureOf(rows, list) { return rows.map(row => row.id + '|' + row.kind).join('\n') + '#' + (list || this.list()).map(entry => entry.code).join(',') + '#' + this.target; },
    /** One row shows the original and the translation as they are in the model (not the box that has the keyboard). */
    fillRow(line, row) {
      const original = this.toText(row.kind, deckLanguages.readUnit(row.element)), shown = line.querySelector('.trans-original');
      if (row.kind === 'text' && this.INLINE_TAG_TEST.test(original)) shown.innerHTML = this.cleanHtml(original);   // (the formatted parts show marked, not as tags)
      else shown.textContent = original;
      shown.querySelectorAll('a').forEach(link => link.removeAttribute('href'));   // (the original is for reading: its links do not open)
      const field = line.querySelector('textarea'), translation = deckLanguages.translationOf(row.element, this.target);
      const text = translation === null ? '' : this.toText(row.kind, translation);
      if (field !== document.activeElement || field.dataset.shown !== field.value) { if (field.value !== text) field.value = text; }
      field.dataset.shown = field.value;
      line.classList.toggle('is-missing', translation === null);
      line.querySelector('.trans-chip').textContent = ui(translation === null ? 'editor.transToDo' : 'editor.transDone');
      const warn = line.querySelector('.trans-warn');   // (the original has formatting that the translation lost)
      warn.hidden = !(row.kind === 'text' && translation && this.INLINE_TAG_TEST.test(original) && !this.INLINE_TAG_TEST.test(translation));
      warn.textContent = ui('editor.transLostFormat');
      warn.title = ui('editor.transLostFormatTip');
    },
    /** After a change made elsewhere (undo, a typed text, an import): the numbers and the texts that changed. */
    refresh() {
      if (!this.isOpen()) return;
      const rows = this.rows();
      if (this.signatureOf(rows) !== this.signature) { this.render(); return; }
      this.rowList = rows;
      this.box.querySelectorAll('.trans-row').forEach(line => this.fillRow(line, rows[Number(line.dataset.row)]));
      this.renderProgress(rows);
      this.filterRows();
    },
    /** Only texts not translated yet (the box ticked): the other rows and the slides without a row are hidden. */
    filterRows() {
      const box = this.box;
      box.querySelectorAll('.trans-row').forEach(line => { line.hidden = this.onlyMissing && !line.classList.contains('is-missing'); });
      box.querySelectorAll('.trans-slide').forEach(section => { section.hidden = !section.querySelector('.trans-row:not([hidden])'); });
      this.say(ui('editor.transShown', { count: box.querySelectorAll('.trans-row:not([hidden])').length }));
    },
    /** The progress of each language: its name, a bar and "42 of 60 texts (70%)". */
    renderProgress(rows) {
      const list = this.box.querySelector('.trans-progress');
      list.replaceChildren();
      this.list().forEach(entry => {
        const { done, total } = this.progress(entry.code, rows), percent = total ? Math.round(100 * done / total) : 100;
        const item = document.createElement('li');
        item.classList.toggle('is-current', entry.code === this.target);
        item.innerHTML = '<button type="button" data-trans="pick" data-code="' + escapeHtml(entry.code) + '" aria-pressed="' + (entry.code === this.target) + '"><b></b><i class="trans-meter" style="--p:' + percent + '%"></i><span></span></button>';
        item.querySelector('b').textContent = entry.name;
        item.querySelector('span').textContent = ui('editor.transProgress', { done, total, percent });
        list.appendChild(item);
      });
    },
    say(words) { const line = this.box && this.box.querySelector('.trans-status'); if (line) line.textContent = words; },
    onClick(event) {
      const button = event.target.closest && event.target.closest('[data-trans]');
      if (!button || button.type === 'checkbox') return;
      const box = this.box, name = button.dataset.trans;
      if (name === 'add') { box.querySelector('.trans-add').hidden = false; box.querySelector('.trans-code').focus(); }
      else if (name === 'add-cancel') box.querySelector('.trans-add').hidden = true;
      else if (name === 'add-ok') {
        if (this.addLanguage(box.querySelector('.trans-code').value, box.querySelector('.trans-name').value)) {
          box.querySelector('.trans-code').value = box.querySelector('.trans-name').value = '';
          box.querySelector('.trans-add').hidden = true;
        }
      }
      else if (name === 'pick') { this.target = button.dataset.code; this.signature = ''; this.render(); }
      else if (name === 'remove') this.removeLanguage(this.target);
      else if (name === 'copy') { const row = this.rowList[Number(button.closest('.trans-row').dataset.row)]; if (row) this.commit(row, this.toText(row.kind, deckLanguages.readUnit(row.element)), true); }
      else if (name === 'copy-empty') this.copyEmpty();
      else if (name === 'csv') this.exportFile('csv');
      else if (name === 'xliff') this.exportFile('xliff');
      else if (name === 'import') editorCanvas.pickFile('.csv,.xlf,.xliff,.txt,text/csv,application/xml,text/xml', file => file.text().then(text => this.importText(text, file.name)).catch(() => showToast(ui('editor.transImportBad'))));
    },
    onChange(event) {
      const target = event.target;
      if (target.matches('[data-trans="missing"]')) { this.onlyMissing = target.checked; this.filterRows(); return; }
      if (target.matches('.trans-row textarea')) { const row = this.rowList[Number(target.closest('.trans-row').dataset.row)]; if (row) this.commit(row, target.value, false); }
    },
    /** A translation typed (or copied) in a row: one undo step. */
    commit(row, text, copied) {
      if (!row.element.isConnected || !this.target) return;
      const value = this.fromText(row.kind, text), before = deckLanguages.translationOf(row.element, this.target) || '';
      if (before === value || (value && this.sameHtml(before, value))) return;
      editor.nextLabel = ui(copied ? 'editor.historyTranslationCopy' : 'editor.historyTranslation');
      try { editor.edit(() => { this.store(row.element, this.target, value); }, { node: row.element }); } finally { editor.nextLabel = null; }
    },
    /** Every text without a translation gets the original as its translation (names, numbers, words that stay): one undo step. */
    copyEmpty() {
      const todo = this.rowList.filter(row => deckLanguages.translationOf(row.element, this.target) === null);
      if (!todo.length) { this.say(ui('editor.transNothingEmpty')); return; }
      editor.nextLabel = ui('editor.historyTranslationCopy');
      try {
        editor.edit(() => todo.forEach(row => { if (this.store(row.element, this.target, deckLanguages.readUnit(row.element))) editor.changedNodes.add(row.scene); }));
      } finally { editor.nextLabel = null; }
      this.say(ui('editor.transCopied', { count: todo.length }));
    },

    /* ---- Export and import: CSV and XLIFF ---- */
    /** The rows for a file: { slide, id, kind, original, translation }, the words as a person reads them. */
    fileRows() {
      return this.rowList.map(row => ({ slide: row.scene.getAttribute('data-name'), id: row.id, kind: row.kind, original: this.toText(row.kind, deckLanguages.readUnit(row.element)),
        translation: (value => value === null ? '' : this.toText(row.kind, value))(deckLanguages.translationOf(row.element, this.target)) }));
    },
    csvCell(text) { return '"' + String(text).replace(/"/g, '""') + '"'; },
    xmlText(text) { return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); },
    exportFile(format) {
      if (!this.target) return;
      const rows = this.fileRows(), base = currentFileName().replace(/\.html?$/i, '') + '-' + this.target;
      let text, name, type;
      if (format === 'csv') {
        text = '﻿' + [['slide', 'id', 'kind', 'original', this.target]].concat(rows.map(row => [row.slide, row.id, row.kind, row.original, row.translation])).map(line => line.map(cell => this.csvCell(cell)).join(',')).join('\r\n') + '\r\n';
        name = base + '.csv'; type = 'text/csv;charset=utf-8';
      } else {
        text = '<?xml version="1.0" encoding="UTF-8"?>\n<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">\n<file original="' + this.xmlText(currentFileName()) + '" source-language="' + this.originalCode() +
          '" target-language="' + this.target + '" datatype="plaintext">\n<body>\n' + rows.map(row => '<trans-unit id="' + this.xmlText(row.id) + '" resname="' + this.xmlText(row.kind) + '" xml:space="preserve"><source>' + this.xmlText(row.original) +
          '</source><target' + (row.translation ? '' : ' state="needs-translation"') + '>' + this.xmlText(row.translation) + '</target></trans-unit>').join('\n') + '\n</body>\n</file>\n</xliff>\n';
        name = base + '.xlf'; type = 'application/xliff+xml;charset=utf-8';
      }
      downloadFile(name, text, type);
      this.say(ui('editor.transExported', { file: name }));
      showToast(ui('editor.transExported', { file: name }));
    },
    /** The cells of a CSV text (quotes, doubled quotes and line breaks inside quotes; the separator is , ; or a tab). */
    parseCsv(text) {
      const source = String(text).replace(/^﻿/, '');
      const first = source.split(/\r?\n/)[0] || '';
      const separator = [',', ';', '\t'].map(mark => [mark, first.split(mark).length]).sort((a, b) => b[1] - a[1])[0][0];
      const rows = [];
      let row = [], cell = '', quoted = false;
      for (let at = 0; at < source.length; at++) {
        const character = source[at];
        if (quoted) {
          if (character === '"') { if (source[at + 1] === '"') { cell += '"'; at++; } else quoted = false; } else cell += character;
        } else if (character === '"' && !cell) quoted = true;
        else if (character === separator) { row.push(cell); cell = ''; }
        else if (character === '\n' || character === '\r') { if (character === '\r' && source[at + 1] === '\n') at++; row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += character;
      }
      if (cell || row.length) { row.push(cell); rows.push(row); }
      return rows.filter(line => line.some(value => value.trim()));
    },
    /** The entries of a file: { code, entries: [{ id, slide, original, text }] } (code: the language it names, or ''); null when it is no export. */
    readFile(text) {
      if (/^\s*<\?xml|^\s*<xliff/i.test(text)) {
        const xml = new DOMParser().parseFromString(text, 'application/xml');
        if (xml.querySelector('parsererror')) return null;
        const file = xml.querySelector('file'), units = Array.from(xml.querySelectorAll('trans-unit'));
        if (!units.length) return null;
        return { code: file ? (file.getAttribute('target-language') || '').toLowerCase().replace(/_/g, '-') : '', entries: units.map(unit => {
          const id = unit.getAttribute('id') || '', source = unit.querySelector('source'), target = unit.querySelector('target');
          return { id, slide: id.split('#')[0], original: source ? source.textContent : undefined, text: target ? target.textContent : '' };
        }) };
      }
      const table = this.parseCsv(text);
      if (table.length < 2) return null;
      const header = table[0].map(cell => cell.trim().toLowerCase());
      const column = name => header.indexOf(name);
      const known = this.list().map(entry => entry.code);
      let at = header.findIndex((cell, index) => index > 2 && known.includes(cell));
      if (at < 0) at = column('translation');
      if (at < 0) at = header.length - 1;
      const idColumn = column('id'), slideColumn = column('slide'), originalColumn = column('original');
      if (at < 0 || (idColumn < 0 && originalColumn < 0)) return null;
      // the language a column names, even when this deck does not have it (the code of an export; not the words id or translation)
      const named = known.includes(header[at]) ? header[at] : (at > 0 && header[at] !== 'id' && deckLanguages.PATTERN.test(header[at].replace(/_/g, '-')) ? header[at].replace(/_/g, '-') : '');
      return { code: named, entries: table.slice(1).map(line => {
        const id = idColumn >= 0 ? (line[idColumn] || '').trim() : '';
        return { id, slide: slideColumn >= 0 ? (line[slideColumn] || '').trim() : id.split('#')[0], original: originalColumn >= 0 ? line[originalColumn] : undefined, text: line[at] || '' };
      }) };
    },
    /** A file read: each entry goes to the text it names (its id, when the original is still the same, else the same original on that slide). One undo step. */
    importText(text, fileName) {
      const data = this.readFile(text);
      if (!data) { showToast(ui('editor.transImportBad')); return; }
      let code = this.target;
      const named = this.list().find(entry => entry.code === data.code || (data.code && entry.code.split('-')[0] === data.code.split('-')[0]));
      if (data.code && !named) { const words = ui('editor.transImportLanguage', { code: data.code }); this.say(words); showToast(words); return; }   // (its language is not in this presentation: never into another one)
      if (named) {
        if (named.code !== this.target && !askToConfirm(ui('editor.transImportOther', { file: named.name, shown: this.nameOf(this.target) }))) return;
        code = named.code;
      }
      if (!code) return;
      const rows = this.rows(), used = new Set(), changes = [];
      let skipped = 0, same = 0;
      data.entries.forEach(entry => {
        const matches = row => !used.has(row) && (entry.original === undefined || this.sameWords(this.toText(row.kind, deckLanguages.readUnit(row.element)), entry.original));
        const row = rows.find(item => item.id === entry.id && matches(item)) || rows.find(item => (!entry.slide || item.scene.getAttribute('data-name') === entry.slide) && entry.original !== undefined && matches(item));
        if (!row) { skipped++; return; }
        used.add(row);
        if (!String(entry.text).trim()) return;   // (no words: what is there stays)
        const value = this.fromText(row.kind, entry.text);
        if (!value) return;
        const before = deckLanguages.translationOf(row.element, code) || '';
        if (before === value || (before && (this.sameShown(before, value) || this.sameShown(this.cleanHtml(before), value)))) { same++; return; }   // (written the same way after cleaning: nothing to change)
        changes.push([row, value]);
      });
      if (!changes.length) { const words = ui(skipped ? 'editor.transImported' : same ? 'editor.transUpToDate' : 'editor.transImportNothing', { count: 0, skipped, same }); this.say(words); showToast(words); return; }
      this.target = code;
      editor.nextLabel = ui('editor.historyTranslationImport');
      try { editor.edit(() => changes.forEach(([row, value]) => { this.store(row.element, code, value); editor.changedNodes.add(row.scene); })); } finally { editor.nextLabel = null; }
      const words = ui('editor.transImported', { count: changes.length, skipped, same });
      this.say(words);
      showToast(words);
    },

    /* ---- Save one language… ---- */
    /** A window to save a copy with one language written into the HTML (the other languages left out). */
    openSaveOne() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.saveOneTitle'), { icon: 'globe' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note"></p><label class="editor-field"><span class="saveone-language-label"></span><select class="saveone-language"></select></label>' +
        '<label class="editor-check"><input type="checkbox" class="saveone-view"><span class="saveone-view-label"></span></label>' +
        '<div class="editor-buttons"><button type="button" class="is-primary saveone-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), select = box.querySelector('.saveone-language'), view = box.querySelector('.saveone-view');
      box.querySelector('.editor-note').textContent = ui('editor.saveOneNote');
      box.querySelector('.saveone-language-label').textContent = ui('editor.saveOneChoose');
      box.querySelector('.saveone-view-label').textContent = ui('editor.saveOneViewOnly');
      select.replaceChildren(new Option(ui('editor.langOriginal', { name: this.originalName() }), ''), ...this.list().map(entry => new Option(entry.name, entry.code)));
      select.value = this.code();
      view.checked = true;
      box.querySelector('.saveone-go').textContent = ui('editor.saveOneGo');
      box.querySelector('.saveone-go').addEventListener('click', () => {
        const code = select.value, viewOnly = view.checked;
        editor.closeDialog();
        this.saveOne(code, viewOnly);
      });
    },
    /** Writes the copy: the slides in `code` ('' the original), no other language, as a new file (with its own deck id). */
    async saveOne(code, viewOnly) {
      editorCanvas.finishTyping();
      const name = currentFileName().replace(/\.html?$/i, '') + '-' + (code || this.originalCode()) + '.html';
      await editor.writeNewFile(name, editor.serialize(Object.assign({ newFile: true, language: code || this.originalCode() }, viewOnly ? { withoutEditor: true } : {})), viewOnly);
    },
  };

