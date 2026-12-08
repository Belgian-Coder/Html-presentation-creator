//@ Section 17: editorLanguages methods for the switcher, CSV and XLIFF, save one language, second half of 17-editor-languages.
//@ inside: const editorLanguages = { ... } (from 17-editor-languages; the object ends here)
//@ uses: editor, deckLanguages, showToast, LANGUAGE_NAMES, editorCanvas, deck, currentFileName, scenes, countUpMarks, translationMarks, translationReview, machineTranslation, frenchTypographyHtml, frenchTypography, splitFormatting, formattingChipLabels, joinFormatting (from 17-editor-core, 04b-languages, 03c-interface, 18-editor-canvas, 02-state, 05c-count-ups, 17-editor-translate-run, 17-editor-translate-review, 17-editor-translate-text, 17-editor-typography)
//@ where: editor-only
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
    /** The language code for a code or a name typed ("nl", "pt_BR", "German", "Deutsch", and in the deck's or the browser's language "Frans", "Néerlandais"); checked by the caller. */
    codeOf(codeText) {
      const code = String(codeText).trim().toLowerCase().replace(/_/g, '-');
      if (deckLanguages.PATTERN.test(code)) return code;
      const namers = typeof Intl === 'object' && Intl.DisplayNames ? ['en', this.originalCode(), ...(navigator.languages || [])].map(lang => { try { return new Intl.DisplayNames([lang], { type: 'language' }); } catch (error) { return null; } }).filter(Boolean) : [];
      return Object.keys(LANGUAGE_NAMES).find(known => LANGUAGE_NAMES[known].toLowerCase() === code || namers.some(namer => (namer.of(known) || '').toLowerCase() === code)) || code;
    },
    /** Adds a language to the deck (one undo step); false when the code is wrong or already there. */
    addLanguage(codeText, nameText) {
      const code = this.codeOf(codeText);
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
    /** Removes a language and all its translations, after asking (one undo step). */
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
          translationMarks.dropLanguage(editor.model, code);
        });
      } finally { editor.nextLabel = null; }
    },

    /** Sets the language the slides are written in (<html lang>), one undo step; count-up marks that were the old language's own keep following the language. A language the deck has as a translation is refused. */
    setOriginal(codeText) {
      const code = this.codeOf(codeText);
      if (!deckLanguages.PATTERN.test(code)) { showToast(ui('editor.langBadCode')); return false; }
      if (code === this.originalCode()) return true;
      if (this.list().some(entry => entry.code === code)) { showToast(ui('editor.langOriginalTaken', { name: this.nameOf(code) })); return false; }
      const name = LANGUAGE_NAMES[code] || code;
      editorCanvas.finishTyping();
      editor.listPictures = null;
      editor.nextLabel = ui('editor.historyLangOriginal', { name });
      const before = this.originalCode();
      try {
        editor.edit(() => {
          // a count-up's marks that were the old language's own (stored by typing in older files) followed it: they follow the new one too
          editor.model.querySelectorAll('.count-up[data-separator], .count-up[data-decimal]').forEach(number => {
            if (Object.keys(countUpMarks(number, before)).length) return;
            number.removeAttribute('data-separator');
            number.removeAttribute('data-decimal');
            editor.changedNodes.add(number.closest('section.scene') || number);
          });
          editor.model.documentElement.setAttribute('lang', code);
        });
      } finally { editor.nextLabel = null; }
      this.renderBar();
      showToast(ui('editor.langOriginalSet', { name }));
      return true;
    },
    /** The Language of the slides window: Nederlands, Français, English, or another code typed. */
    openOriginalWindow() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.langOriginalTitle'), { icon: 'globe' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note"></p><div class="editor-buttons lang-original-choices"></div>' +
        '<label class="trans-pick"><span></span><input type="text" class="trans-code" list="langOriginalCodes" maxlength="12" autocomplete="off" spellcheck="false"></label>' +
        '<datalist id="langOriginalCodes"></datalist><div class="editor-buttons"><button type="button" class="is-primary lang-original-ok"></button></div></div>';
      grid.querySelector('.editor-note').textContent = ui('editor.langOriginalIntro', { name: this.originalName() });
      grid.querySelector('.trans-pick span').textContent = ui('editor.langOriginalOther');
      grid.querySelector('.lang-original-ok').textContent = ui('editor.langOriginalOk');
      const choices = grid.querySelector('.lang-original-choices'), field = grid.querySelector('.trans-code');
      ['nl', 'fr', 'en'].forEach(code => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = LANGUAGE_NAMES[code];
        button.setAttribute('aria-pressed', String(code === this.originalCode()));
        button.addEventListener('click', () => { if (this.setOriginal(code)) editor.closeDialog(); });
        choices.appendChild(button);
      });
      Object.keys(LANGUAGE_NAMES).forEach(code => grid.querySelector('#langOriginalCodes').appendChild(new Option(LANGUAGE_NAMES[code], code)));
      const done = () => { if (field.value.trim() && this.setOriginal(field.value)) editor.closeDialog(); };
      grid.querySelector('.lang-original-ok').addEventListener('click', done);
      field.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); done(); } });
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
        const slides = Array.from(new Set(rows.filter(row => this.missing(row, entry.code)).map(row => (row.scene.getAttribute('data-title') || '').trim() || row.scene.getAttribute('data-name'))));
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
          '<label class="trans-pick trans-only"><span data-t="only"></span><select class="trans-filter" data-trans="filter"></select></label>' +
          '<button type="button" class="trans-tool" data-trans="machine"></button><button type="button" class="trans-tool" data-trans="glossary"></button></div>' +
        '<div class="trans-glossary" hidden></div><progress class="trans-run-bar" max="1" hidden></progress><button type="button" class="trans-retry" data-trans="retry-download" hidden></button>' +
        '<div class="trans-add" hidden><label class="trans-pick"><span data-t="pick"></span><select class="trans-choice"></select></label>' +
          '<label class="trans-pick trans-other" hidden><span data-t="code"></span><input type="text" class="trans-code" list="transLanguageCodes" maxlength="12" autocomplete="off" spellcheck="false"></label>' +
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
      say('only', 'editor.transShow'); say('code', 'editor.transAddCode'); say('pick', 'editor.transAddPick'); say('name', 'editor.transAddName');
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
      box.querySelector('.trans-choice').addEventListener('change', () => this.pickLanguage());
      box.addEventListener('click', event => this.onClick(event));
      box.addEventListener('change', event => this.onChange(event));
      box.addEventListener('keydown', event => {
        if (event.key === 'Enter' && event.target.matches('.trans-code, .trans-name, .trans-choice')) { event.preventDefault(); this.onClick({ target: box.querySelector('[data-trans="add-ok"]') }); }
      });
      new MutationObserver((records, observer) => { if (dialog.hidden) { observer.disconnect(); this.box = null; translationReview.closed(); } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      translationReview.setUp(box);
      this.target = this.code() || this.target || '';
      this.signature = '';
      this.render();
      if (adding || !this.list().length) this.showAdd();
    },
    /** Opens the Add a language fields: a list of language names (the ones the deck has not got; Other… types a code), the first one picked. */
    showAdd() {
      const box = this.box, choice = box.querySelector('.trans-choice'), have = new Set([this.originalCode(), ...this.list().map(entry => entry.code)]);
      const first = ['en', 'fr', 'nl', 'de', 'es', 'it'].filter(code => !have.has(code)), rest = Object.keys(LANGUAGE_NAMES).filter(code => !have.has(code) && !first.includes(code)).sort((a, b) => LANGUAGE_NAMES[a].localeCompare(LANGUAGE_NAMES[b]));
      choice.replaceChildren(...first.concat(rest).map(code => new Option(LANGUAGE_NAMES[code] + ' (' + code + ')', code)), new Option(ui('editor.transAddOther'), ''));
      box.querySelector('.trans-add').hidden = false;
      box.querySelector('.trans-name').dataset.auto = '1';
      this.pickLanguage();
      choice.focus();
    },
    /** A language picked in the list: its code and name in the fields (Other…: the code field to type in). */
    pickLanguage() {
      const box = this.box, code = box.querySelector('.trans-choice').value, field = box.querySelector('.trans-code'), name = box.querySelector('.trans-name');
      box.querySelector('.trans-other').hidden = !!code;
      field.value = code;
      if (!name.value || name.dataset.auto === '1') { name.value = code ? LANGUAGE_NAMES[code] : ''; name.dataset.auto = '1'; }
      if (!code) field.focus();
    },
    /** Draws the window: the language list, the progress and the table. */
    render() {
      const box = this.box;
      if (!box) return;
      const list = this.list();
      if (!list.some(entry => entry.code === this.target)) this.target = list.length ? list[0].code : '';
      ['remove', 'csv', 'xliff', 'import', 'copy-empty'].forEach(name => { box.querySelector('[data-trans="' + name + '"]').disabled = !this.target; });
      box.querySelectorAll('.trans-head, .trans-buttons, .trans-only, .trans-tool, [data-trans="remove"]').forEach(element => { element.hidden = !list.length; });   // (one language: nothing to translate yet)
      translationReview.renderTools();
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
      const twins = this.twins = this.twinsOf(rows), shownOnce = new Set([].concat(...twins.values()));
      let slide = null, section = null;
      rows.forEach((row, index) => {
        if (shownOnce.has(row)) return;   // (the same words as a row before it: translated there, once)
        if (row.scene !== slide) {
          slide = row.scene;
          section = document.createElement('section');
          section.className = 'trans-slide';
          const heading = document.createElement('h4');
          heading.textContent = (editor.modelScenes().indexOf(slide) + 1) + '. ' + ((slide.getAttribute('data-title') || '').trim() || slide.getAttribute('data-name'));
          section.appendChild(heading);
          translationReview.decorateSlide(section, slide);
          table.appendChild(section);
        }
        const line = document.createElement('div');
        line.className = 'trans-row';
        line.dataset.row = String(index);
        line.innerHTML = '<span class="trans-kind"><span></span><i class="trans-chip"></i><i class="trans-chip trans-warn" hidden></i></span><div class="trans-original"></div><textarea class="trans-field" rows="2" spellcheck="true"></textarea><div class="trans-actions"><button type="button" data-trans="copy"></button></div>';
        line.querySelector('.trans-kind span').textContent = ui('editor.transKind_' + row.label);
        line.querySelector('[data-trans="copy"]').textContent = ui('editor.transCopy');
        line.querySelector('[data-trans="copy"]').title = ui('editor.transCopyTip');
        line.querySelector('textarea').setAttribute('aria-label', ui('editor.transRowLabel', { number: index + 1 }));
        if (twins.has(row)) { const more = document.createElement('i'); more.className = 'trans-chip trans-twins'; more.textContent = ui('editor.transTwins', { count: twins.get(row).length + 1 }); more.title = ui('editor.transTwinsTip'); line.querySelector('.trans-kind').appendChild(more); }
        section.appendChild(line);
        this.fillRow(line, row);
      });
      this.renderProgress(rows);
      this.filterRows();
    },
    /** Rows with the same words as an earlier row (a deck title, a slide title and a heading that say the same) and the same translation so far: Map first row -> [the later ones], translated once. */
    twinsOf(rows) {
      const firsts = new Map(), twins = new Map();
      rows.forEach(row => {
        if (row.wordless || (row.kind !== 'title' && row.kind !== 'text')) return;
        const words = this.toText(row.kind, deckLanguages.readUnit(row.element)).replace(/\s+/g, ' ').trim();
        if (!words || this.TAG_TEST.test(words)) return;
        const key = words + '\u0000' + this.shownTranslation(row), first = firsts.get(key);
        if (!first) firsts.set(key, row);
        else twins.set(first, (twins.get(first) || []).concat([row]));
      });
      return twins;
    },
    /** The translation of a row in the target language as a person reads it (null: none), so a title and a heading compare alike. */
    shownTranslation(row) { const value = deckLanguages.translationOf(row.element, this.target); return value === null ? null : this.toText(row.kind, value); },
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
      this.chipField(line, row, translation);   // (a translation with formatting: its tags as chips)
      line.classList.toggle('is-missing', this.missing(row, this.target));
      line.querySelector('.trans-chip').textContent = ui(this.missing(row, this.target) ? 'editor.transToDo' : 'editor.transDone');
      const warn = line.querySelector('.trans-warn');   // (the original has formatting that the translation lost)
      warn.hidden = !(row.kind === 'text' && translation && this.INLINE_TAG_TEST.test(original) && !this.INLINE_TAG_TEST.test(translation));
      warn.textContent = ui('editor.transLostFormat');
      warn.title = ui('editor.transLostFormatTip');
      field.lang = this.target;   // (the spelling check of the translation's language)
      translationReview.decorateRow(line, row);
      line.dataset.stamp = this.rowStamp(row);
    },
    /** The field of a row whose translation has formatting: the tags show as chips that cannot be typed into (the textarea hides and
        keeps the HTML); other rows keep the textarea. Being typed in, the field is left alone. */
    chipField(line, row, translation) {
      const field = line.querySelector('textarea'), chips = row.kind === 'text' && translation !== null && this.INLINE_TAG_TEST.test(translation);
      let box = line.querySelector('.trans-chips');
      if (!chips && !box) return;
      if (!box) box = this.makeChipField(field);
      box.hidden = !chips;
      field.hidden = chips;
      box.classList.toggle('trans-field', chips);
      field.classList.toggle('trans-field', !chips);
      if (!chips || (box === document.activeElement && box.value !== box.dataset.shown) || box.dataset.shown === translation) return;
      box.lang = this.target;
      box.parts = splitFormatting(translation);
      const labels = formattingChipLabels(box.parts);
      box.replaceChildren(...box.parts.map((part, at) => {
        if (!part.tag) return document.createTextNode(this.htmlText(part.raw));
        const chip = document.createElement('span');
        chip.className = 'trans-tag';
        chip.contentEditable = 'false';
        chip.dataset.part = String(at);
        chip.textContent = labels[at];
        chip.title = part.raw;
        return chip;
      }));
      box.dataset.shown = translation;
    },
    /** A piece of HTML as the text it shows ("&amp;" is "&"). */
    htmlText(raw) { const box = document.createElement('textarea'); box.innerHTML = raw; return box.value; },
    /** Makes the chip field after the textarea `field`: one line of text with chips; its value is its HTML (joinFormatting), written into the textarea when the keyboard leaves it. */
    makeChipField(field) {
      const box = document.createElement('div');
      box.className = 'trans-chips';
      box.setAttribute('role', 'textbox');
      box.setAttribute('aria-label', field.getAttribute('aria-label') + ' · ' + ui('editor.transChipsHint'));
      box.title = ui('editor.transChipsHint');
      box.spellcheck = true;
      box.contentEditable = 'plaintext-only';
      if (box.contentEditable !== 'plaintext-only') box.contentEditable = 'true';   // (a browser without it: a paste is made plain below)
      const tokens = () => {
        const list = [], add = text => { const last = list[list.length - 1]; if (last && last.text !== undefined) last.text += text; else list.push({ text }); };
        const walk = node => node.childNodes.forEach(child => {
          if (child.nodeType === 3) add(child.nodeValue);
          else if (child.dataset && child.dataset.part !== undefined) list.push({ part: Number(child.dataset.part) });
          else if (child.nodeName === 'BR') add(' ');
          else if (child.nodeType === 1) walk(child);
        });
        walk(box);
        return list;
      };
      Object.defineProperty(box, 'value', { get: () => joinFormatting(box.parts || [], tokens(), raw => this.htmlText(raw)) });
      box.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.altKey) event.preventDefault(); });   // (one line, as on the slide)
      box.addEventListener('paste', event => {
        if (box.contentEditable === 'plaintext-only') return;
        event.preventDefault();
        document.execCommand('insertText', false, (event.clipboardData && event.clipboardData.getData('text/plain')) || '');
      });
      box.addEventListener('focusout', () => {
        const value = box.value;
        if (value === box.dataset.shown) return;
        box.dataset.shown = value;
        field.value = value;
        field.dispatchEvent(new Event('change', { bubbles: true }));   // (the textarea's change: one undo step, as when it was typed there)
      });
      field.after(box);
      return box;
    },
    /** After a change made elsewhere (undo, a typed text, an import): the numbers and the texts that changed. */
    refresh() {
      if (!this.isOpen()) return;
      const rows = this.rows();
      if (this.signatureOf(rows) !== this.signature) { this.render(); return; }
      this.rowList = rows;
      const changed = new Set();   // (only the rows whose words, translation or state changed are drawn again: one typed text is one row and its twins)
      this.box.querySelectorAll('.trans-row').forEach(line => { const row = rows[Number(line.dataset.row)]; if (line.dataset.stamp !== this.rowStamp(row)) { this.fillRow(line, row); changed.add(line.closest('.trans-slide')); } });
      this.renderProgress(rows);
      this.filterRows(changed);
    },
    /** A short text of what a row shows (its words, translation, state, register and failure): the same stamp needs no redraw. */
    rowStamp(row) {
      const code = this.target, register = machineTranslation.glossary().register[code.split('-')[0]] || '';
      return [code, register, translationReview.failed.has(row.element), deckLanguages.readUnit(row.element), deckLanguages.translationOf(row.element, code), row.element.getAttribute(translationMarks.ATTRIBUTE)].join('\u0001');
    },
    /** Only texts not translated yet (the box ticked): the other rows and the slides without a row are hidden. `sections`: only these slides changed (else all). */
    filterRows(sections) {
      const box = this.box, within = sections ? Array.from(sections).filter(Boolean) : Array.from(box.querySelectorAll('.trans-slide'));
      within.forEach(section => section.querySelectorAll('.trans-row').forEach(line => { const hide = !translationReview.shows(line); if (line.hidden !== hide) line.hidden = hide; }));
      within.forEach(section => { section.hidden = !section.querySelector('.trans-row:not([hidden])'); translationReview.countSlide(section); });
      translationReview.renderTools();
      this.say([translationReview.message, ui('editor.transShown', { count: box.querySelectorAll('.trans-row:not([hidden])').length })].filter(Boolean).join(' '));   // (the last review message stays until the next one)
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
    /** The status line of the Translations window. */
    say(words) { const line = this.box && this.box.querySelector('.trans-status'); if (line) line.textContent = words; },
    /** A button in the Translations window. */
    onClick(event) {
      const button = event.target.closest && event.target.closest('[data-trans]');
      if (!button || button.type === 'checkbox') return;
      const box = this.box, name = button.dataset.trans;
      if (name === 'add') this.showAdd();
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
      else translationReview.onClick(button, name, event);
    },
    /** A field in the Translations window changed: the "only missing" filter, or a translation. */
    onChange(event) {
      const target = event.target;
      if (target.matches('[data-trans="filter"]')) { this.filter = target.value; translationReview.message = ''; this.filterRows(); return; }
      if (translationReview.onChange(target)) return;
      if (target.matches('.trans-row textarea')) { const row = this.rowList[Number(target.closest('.trans-row').dataset.row)]; if (row) this.commit(row, target.value, false); }
    },
    /** A translation typed (or copied) in a row: one undo step. */
    commit(row, text, copied) {
      if (!row.element.isConnected || !this.target) return;
      if (this.target.split('-')[0] === 'fr' && !copied) text = row.kind === 'text' ? frenchTypographyHtml(text) : frenchTypography(text);   // (French spacing and apostrophes, as on the slide)
      const value = this.fromText(row.kind, text), before = deckLanguages.translationOf(row.element, this.target) || '';
      if (before === value || (value && this.sameHtml(before, value))) return;
      editor.nextLabel = ui(copied ? 'editor.historyTranslationCopy' : 'editor.historyTranslation');
      const was = this.shownTranslation(row), twins = ((this.twins && this.twins.get(row)) || []).filter(twin => twin.element.isConnected && this.shownTranslation(twin) === was);   // (the same words elsewhere: the same translation)
      try {
        editor.edit(() => { this.store(row.element, this.target, value); twins.forEach(twin => { if (this.store(twin.element, this.target, this.fromText(twin.kind, text))) editor.changedNodes.add(twin.scene); }); }, { node: row.element });
      } finally { editor.nextLabel = null; }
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
    /** One CSV cell: the text in double quotes. */
    csvCell(text) { return '"' + String(text).replace(/"/g, '""') + '"'; },
    /** Text safe inside XML. */
    xmlText(text) { return String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); },
    /** Downloads the translations of the chosen language as CSV or XLIFF. */
    exportFile(format) {
      if (!this.target) return;
      const rows = this.fileRows(), base = exportStem() + '-' + this.target;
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
    /** Writes the copy (P-nl.html, view only P-nl-view.html): the slides in `code` ('' the original), no other language, as a new file (with its own deck id); view only: also no presenter view or notes. */
    async saveOne(code, viewOnly) {
      editorCanvas.finishTyping();
      const name = exportStem() + '-' + (code || this.originalCode()) + (viewOnly ? '-view' : '') + '.html';   // (the view-only copy and the editable one never share a name)
      await editor.writeNewFile(name, editor.serialize(Object.assign({ newFile: true, language: code || this.originalCode() }, viewOnly ? { withoutEditor: true, withoutPresenter: true, withoutNotes: true } : {})), viewOnly);
    },
  };

