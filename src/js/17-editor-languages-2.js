//@ Section 17: editorLanguages methods for the switcher, CSV and XLIFF, save one language, second half of 17-editor-languages.
//@ inside: const editorLanguages = { ... } (from 17-editor-languages-canvas)
//@ uses: onDeviceAI, localAI, editor, deckLanguages, showToast, LANGUAGE_NAMES, editorCanvas, countUpMarks, translationMarks, translationReview, splitFormatting, formattingChipLabels, formattingChipName, TRANSLATE_VOID, joinFormatting, askToConfirm, ui, emptyState (from 17-editor-ai, 17-editor-ai-local, 17-editor-core-editor, 04b-languages, 03c-interface, 18-editor-canvas-fx, 05c-count-ups, 17-editor-translate-run, 17-editor-translate-review, 17-editor-translate-text, 04-texts, 20-editor-gallery)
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
    /** The code to translate into for `target`: itself, else the one listed language of the same base ("nl" finds "nl-be"). */
    nearCode(target) {
      const codes = this.list().map(entry => entry.code), near = codes.filter(code => code.split('-')[0] === target.split('-')[0]);
      return codes.includes(target) || near.length !== 1 ? target : near[0];
    },
    /** Removes a language and all its translations, after asking (one undo step). */
    removeLanguage(code) {
      const entry = this.list().find(item => item.code === code);
      const own = ['data-narration', 'data-transcript', ...deckLanguages.NARRATION.slice(1)].map(name => name + '-' + code);
      const spoken = !!entry && editor.modelScenes().some(scene => own.some(name => scene.hasAttribute(name)));   // (its narration goes too: said in the question)
      if (!entry || !askToConfirm(ui(spoken ? 'editor.transRemoveAskSound' : 'editor.transRemoveAsk', { name: entry.name }))) return;
      if (machineTranslation.job && machineTranslation.job.code === code) machineTranslation.stop();   // (its texts would come back without the language)
      editorCanvas.finishTyping();
      if (this.code() === code) this.chosen = '';
      editor.listPictures = null;
      editor.nextLabel = ui('editor.historyLangRemove', { name: entry.name });
      try {
        editor.edit(() => {
          this.writeList(this.list().filter(item => item.code !== code));
          editor.model.querySelectorAll('[data-tr-' + code + ']').forEach(element => { element.removeAttribute('data-tr-' + code); editor.changedNodes.add(element.closest('section.scene') || element); });
          translationMarks.dropLanguage(editor.model, code);
          editor.model.querySelectorAll('[data-feedback-' + code + ']').forEach(element => { element.removeAttribute('data-feedback-' + code); editor.changedNodes.add(element.closest('section.scene') || element); });
          dropStoredLanguage(editor.model, code);
          dropGlossaryLanguage(editor.model, code, this.list().map(item => item.code));
          if (!spoken) return;
          const assets = editor.modelAssets(), files = [];
          editor.modelScenes().forEach(scene => {
            if (!own.some(name => scene.hasAttribute(name))) return;
            files.push(scene.getAttribute('data-narration-' + code), scene.getAttribute('data-narration-captions-' + code));
            own.forEach(name => scene.removeAttribute(name));
            editor.changedNodes.add(scene);
          });
          files.forEach(file => { if (file && hasOwn(assets, file) && !assetRefsOf(editor.model).some(ref => ref.name === file) && dataBlocks.readable('deckBlocks', editor.model)) delete assets[file]; });
          writeAssetsOf(editor.model, assets);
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
      let missing = 0, first = '';
      list.forEach(entry => {
        const progress = this.progress(entry.code, this.countedRows(entry.code, rows));   // (round 264: texts with the same words count once, as the Translations window lists them)
        if (progress.done >= progress.total) return;
        missing += progress.total - progress.done;
        first = first || entry.code;   // (Go opens the Translations window on it)
        const slides = Array.from(new Set(rows.filter(row => this.missing(row, entry.code)).map(row => (row.scene.getAttribute('data-title') || '').trim() || row.scene.getAttribute('data-name'))));
        parts.push(ui('editor.checkTranslationLine', { name: entry.name, count: progress.total - progress.done, total: progress.total, slides: slides.slice(0, 3).join(', ') + (slides.length > 3 ? ', …' : '') }));
      });
      return missing ? [[null, null, ui('editor.checkTranslations', { list: parts.join('; ') }), [], 'translation', missing, first]] : [];
    },

    /* ---- The Translations window ---- */
    /** Opens the window (adding: with the new language's fields open). */
    openWindow(adding, wanted) {   // (`wanted`: the language to show in the window, instead of the one the canvas shows)
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.transTitle'), { done: true, icon: 'globe', flow: true, xl: true });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="trans"><p class="editor-note trans-intro"></p>' +
        '<div class="trans-bar"><ul class="trans-progress"></ul>' +
          '<label class="trans-pick trans-only"><span data-t="only"></span><select class="trans-filter" data-trans="filter"></select></label>' +
          '<button type="button" class="trans-tool" data-trans="next-todo"></button>' +
          '<span class="trans-machine"><button type="button" class="trans-tool is-primary" data-trans="machine" aria-describedby="transModel" hidden></button><button type="button" class="trans-tool" data-trans="setup" hidden></button><small class="trans-model" id="transModel" hidden></small></span>' +   // (round 245: Translate everything, its time and its model, in the bar)
          '<span class="trans-io"><button type="button" data-trans="io-menu" aria-expanded="false" aria-haspopup="true"></button><span class="trans-io-menu" hidden>' +   // (More: the less used buttons, so the bar is one short row)
            '<button type="button" data-trans="add"></button><button type="button" data-trans="remove"></button>' +
            '<button type="button" class="trans-tool" data-trans="glossary"></button><hr>' +
            '<button type="button" data-trans="copy-empty"></button><button type="button" data-trans="csv"></button>' +
            '<button type="button" data-trans="xliff"></button><button type="button" data-trans="import"></button></span></span></div>' +
        '<div class="trans-glossary" hidden></div><progress class="trans-run-bar" max="1" hidden></progress><button type="button" class="trans-retry" data-trans="retry-download" hidden></button>' +
        '<div class="trans-add" hidden><label class="trans-pick"><span data-t="pick"></span><select class="trans-choice"></select></label>' +
          '<label class="trans-pick trans-other" hidden><span data-t="code"></span><input type="text" class="trans-code" list="transLanguageCodes" maxlength="12" autocomplete="off" spellcheck="false"></label>' +
          '<label class="trans-pick"><span data-t="name"></span><input type="text" class="trans-name" maxlength="40" autocomplete="off"></label>' +
          '<button type="button" class="is-primary" data-trans="add-ok"></button><button type="button" data-trans="add-cancel"></button>' +
          '<datalist id="transLanguageCodes"></datalist></div>' +
        '<div class="trans-head" aria-hidden="true"><span></span><b data-t="original"></b><b data-t="translation"></b><span></span></div>' +
        '<div class="trans-table"></div>' +
        '<p class="editor-note trans-status" role="status" aria-live="polite"></p></div>';
      const box = this.box = grid.querySelector('.trans');
      grid.whenClosed = () => { this.saveTypedField(); };   // (Esc: the field still typed in is kept, before the rows go)
      const say = (name, key) => box.querySelectorAll('[data-t="' + name + '"]').forEach(element => { element.textContent = ui(key); });
      box.querySelector('.trans-intro').textContent = ui('editor.transIntro');
      box.querySelector('.trans-progress').setAttribute('aria-label', ui('editor.transLanguage'));
      say('only', 'editor.transShow'); say('code', 'editor.transAddCode'); say('pick', 'editor.transAddPick'); say('name', 'editor.transAddName');
      say('original', 'editor.transOriginal'); say('translation', 'editor.transTranslation');
      [['add', 'editor.transAddBtn'], ['remove', 'editor.transRemove'], ['next-todo', 'editor.transNextTodo'], ['add-ok', 'editor.transAddOk'], ['add-cancel', 'editor.cancel'], ['copy-empty', 'editor.transCopyEmpty'], ['csv', 'editor.transExportCsv'],
        ['xliff', 'editor.transExportXliff'], ['import', 'editor.transImport'], ['io-menu', 'editor.transIoMenu']].forEach(([name, key]) => { box.querySelector('[data-trans="' + name + '"]').textContent = ui(key); });
      box.querySelector('[data-trans="next-todo"]').title = ui('editor.transNextTodoTip');
      const codes = box.querySelector('#transLanguageCodes');
      Object.keys(LANGUAGE_NAMES).forEach(code => codes.appendChild(new Option(LANGUAGE_NAMES[code], code)));
      box.querySelector('.trans-code').addEventListener('input', event => {   // (a known code fills in its name)
        const known = LANGUAGE_NAMES[event.target.value.trim().toLowerCase()], name = box.querySelector('.trans-name');
        if (known && (!name.value || name.dataset.auto === '1')) { name.value = known; name.dataset.auto = '1'; }
      });
      box.querySelector('.trans-name').addEventListener('input', event => { event.target.dataset.auto = '0'; });
      box.querySelector('.trans-choice').addEventListener('change', () => this.pickLanguage());
      box.addEventListener('click', event => this.onClick(event));
      box.addEventListener('focusout', event => { const menu = box.querySelector('.trans-io-menu'); if (menu && !menu.hidden && !box.querySelector('.trans-io').contains(event.relatedTarget)) this.closeIoMenu(); });   // (the More list closes when the focus leaves it)
      box.addEventListener('change', event => this.onChange(event));
      box.addEventListener('keydown', event => {
        const menu = box.querySelector('.trans-io-menu');
        if (event.key === 'Escape' && menu && !menu.hidden) { event.preventDefault(); event.stopPropagation(); this.closeIoMenu(); const opener = box.querySelector('[data-trans="io-menu"]'); if (opener) opener.focus(); return; }   // (Esc in the More list closes only the list)
        if (event.key === 'ArrowDown' && event.altKey && !event.ctrlKey && !event.metaKey && !event.target.matches('.trans-row .trans-field')) { event.preventDefault(); this.nextTodo(); return; }   // (Alt+Down: the next text still to do; in a row's text: the next row, translationReview.onKey)
        if (event.key === 'Enter' && event.target.matches('.trans-code, .trans-name, .trans-choice')) { event.preventDefault(); this.onClick({ target: box.querySelector('[data-trans="add-ok"]') }); }
      });
      new MutationObserver((records, observer) => { if (dialog.hidden) { observer.disconnect(); this.box = null; this.building = null; grid.replaceChildren(); translationReview.closed(); } }).observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      translationReview.setUp(box);
      if (onDeviceAI.usingLocal()) localAI.init().then(() => { if (this.box === box) translationReview.renderTools(); });   // (round 245: the local model's kept files are read once: Translate everything or Set up… follows)
      this.target = wanted || this.code() || this.target || '';
      this.signature = '';
      this.render();
      if (adding || !this.list().length) this.showAdd();
    },
    /** The window closes while a row's field has the keyboard: what was typed there is stored (no change or blur event reaches the window then). */
    saveTypedField() {
      const field = document.activeElement;
      if (!this.box || !field || !this.box.contains(field) || !field.matches('.trans-row .trans-field')) return;
      const value = field.value;
      if (value === field.dataset.shown) return;
      const row = this.rowList[Number(field.closest('.trans-row').dataset.row)];
      field.dataset.shown = value;   // (so a focusout of the chip field that follows stores nothing more)
      if (row) this.commit(row, value, false);
    },
    /** Goes to the next text still to translate (after the one with the keyboard, else the first; round to the start): shown and its field focused. */
    nextTodo() {
      const box = this.box, rows = box ? Array.from(box.querySelectorAll('.trans-row.is-missing:not([hidden])')) : [];
      if (!rows.length) { this.say(ui('editor.transNoneLeft')); return; }
      const here = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.trans-row') : null;
      const next = (here && rows.find(row => here.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)) || rows[0];
      next.scrollIntoView({ block: 'center' });
      const field = next.querySelector('.trans-chips:not([hidden]), textarea:not([hidden])');
      if (field) field.focus({ preventScroll: true });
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
      const glossaryPanel = box.querySelector('.trans-glossary');
      if (glossaryPanel && !glossaryPanel.hidden && glossaryPanel.dataset.code !== this.target) {   // (its words belong to the language it was opened for)
        glossaryPanel.hidden = true;
        const toggle = box.querySelector('[data-trans="glossary"]'); if (toggle) toggle.setAttribute('aria-expanded', 'false');
      }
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
      this.twinFollowers = new Set(Array.from(shownOnce, row => row.element));   // (round 247: by element, so a refresh's new row list still finds them; a group counts once)
      this.twinGroups = new Map(Array.from(twins, ([first, list]) => [first.element, list.map(row => row.element)]));
      const queue = rows.map((row, index) => index).filter(index => !shownOnce.has(rows[index])), token = this.building = {};   // (the rows are drawn in pieces: the first ones at once, the rest between frames)
      const state = { slide: null, section: null, at: 0 };
      const drawSome = budget => {
        const made = new Set(), start = performance.now();
        while (state.at < queue.length && (made.size < 2 || performance.now() - start < budget)) {
          const index = queue[state.at++];
          this.drawRow(table, state, rows[index], index, twins);
          made.add(state.section);
        }
        const done = state.at >= queue.length;
        if (done) this.building = null;
        this.filterRows(made, !done);   // (the live status is said once, after the last piece)
        return done;
      };
      this.renderProgress(rows);
      this.drawing = rows;   // (the rows the pieces are drawn from)
      if (drawSome(14)) return;
      const next = () => setTimeout(() => { if (this.building !== token || this.box !== box) return; if (!drawSome(10)) next(); }, 0);
      next();
    },
    /** Draws one row of the table (and the heading of its slide before the first row of a slide). */
    drawRow(table, state, row, index, twins) {
      if (row.scene !== state.slide) {
        state.slide = row.scene;
        state.section = document.createElement('section');
        state.section.className = 'trans-slide';
        const heading = document.createElement('h4');
        heading.textContent = (editor.modelScenes().indexOf(state.slide) + 1) + '. ' + ((state.slide.getAttribute('data-title') || '').trim() || state.slide.getAttribute('data-name'));
        state.section.appendChild(heading);
        translationReview.decorateSlide(state.section, state.slide);
        table.appendChild(state.section);
      }
      const line = document.createElement('div');
      line.className = 'trans-row';
      line.dataset.row = String(index);
      line.innerHTML = '<span class="trans-kind"><span></span><i class="trans-chip"></i><i class="trans-chip trans-warn" hidden></i></span><div class="trans-original"></div><textarea class="trans-field" rows="1" spellcheck="true"></textarea><div class="trans-actions"><button type="button" data-trans="copy"></button></div>';
      line.querySelector('.trans-kind span').textContent = ui('editor.transKind_' + row.label);
      line.querySelector('[data-trans="copy"]').textContent = ui('editor.transCopy');
      line.querySelector('[data-trans="copy"]').title = ui('editor.transCopyTip');
      line.querySelector('textarea').setAttribute('aria-label', ui('editor.transRowLabel', { number: index + 1 }));
      if (twins.has(row)) { const more = document.createElement('i'); more.className = 'trans-chip trans-twins'; more.textContent = ui('editor.transTwins', { count: twins.get(row).length + 1 }); more.title = ui('editor.transTwinsTip'); line.querySelector('.trans-kind').appendChild(more); }
      state.section.appendChild(line);
      this.fillRow(line, row);
    },
    /** Rows with the same words as an earlier row (a deck title, a slide title and a heading that say the same) and the same translation and state so far: Map first row -> [the later ones], translated once. */
    twinsOf(rows, code = this.target) {
      const firsts = new Map(), twins = new Map();
      rows.forEach(row => {
        if (row.wordless || (row.kind !== 'title' && row.kind !== 'text')) return;
        const words = this.twinWords(row);
        if (!words || this.TAG_TEST.test(words)) return;
        const key = this.twinKey(row, code), first = firsts.get(key);
        if (!first) firsts.set(key, row);
        else twins.set(first, (twins.get(first) || []).concat([row]));
      });
      return twins;
    },
    /** The original words of a row as twins are compared. */
    twinWords(row) { return this.toText(row.kind, deckLanguages.readUnit(row.element)).replace(/\s+/g, ' ').trim(); },
    /** What rows drawn as one share: their words, their translation and its state. */
    twinKey(row, code) { return this.twinWords(row) + '\u0000' + this.shownTranslation(row, code) + '\u0000' + translationMarks.status(row.element, code); },
    /** True when a row hidden behind a twin no longer matches it (or its element was replaced): it needs its own row again. */
    twinsSplit(rows) {
      if (!this.twinGroups) return false;
      const byElement = new Map(rows.map(row => [row.element, row]));
      return Array.from(this.twinGroups).some(([leader, followers]) => {
        const first = byElement.get(leader), key = first && this.twinKey(first, this.target);
        return !first || followers.some(element => !byElement.has(element) || this.twinKey(byElement.get(element), this.target) !== key);
      });
    },
    /** The translation of a row in the target language as a person reads it (null: none), so a title and a heading compare alike. */
    shownTranslation(row, code = this.target) { const value = deckLanguages.translationOf(row.element, code); return value === null ? null : this.toText(row.kind, value); },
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
      if (field !== document.activeElement || field.dataset.shown === field.value) { if (field.value !== text) field.value = text; field.dataset.shown = field.value; }   // (words being typed stay)
      this.chipField(line, row, translation);   // (a translation with formatting: its tags as chips)
      const missing = this.missing(row, this.target), same = !missing && this.same(row, this.target);
      line.classList.toggle('is-missing', missing);
      line.classList.toggle('is-same', same);   // (round 298: a copy of the original is marked, not taken for done)
      line.querySelector('.trans-chip').textContent = ui(missing ? 'editor.transToDo' : 'editor.transDone');
      if (field !== document.activeElement) field.rows = Math.min(6, Math.max(1, field.value.split('\n').reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / 70)), 0)));   // (round 298: one line for a short text, more as it grows)
      const warn = line.querySelector('.trans-warn');   // (the original has formatting that the translation lost)
      warn.hidden = !(row.kind === 'text' && translation && this.INLINE_TAG_TEST.test(original) && this.tagKey(original) !== this.tagKey(translation));   // (all of the original's marks gone, or one missing or added)
      warn.textContent = ui('editor.transLostFormat');
      warn.title = ui('editor.transLostFormatTip');
      field.lang = this.target;   // (the spelling check of the translation's language)
      translationReview.decorateRow(line, row);
      if (same && !line.classList.contains('is-machine') && !line.classList.contains('is-outdated')) line.querySelector('.trans-chip').textContent = ui('editor.transSame');   // (round 298: after the review's words: a copy of the original says so)
      line.dataset.stamp = this.rowStamp(row);
    },
    /** The field of a row whose translation has formatting: the tags show as chips that cannot be typed into (the textarea hides and
        keeps the HTML); other rows keep the textarea. Being typed in, the field is left alone. */
    chipField(line, row, translation) {
      const field = line.querySelector('textarea'), chips = row.kind === 'text' && translation !== null && this.INLINE_TAG_TEST.test(translation);
      const hasKeys = chips && field === document.activeElement;
      if (hasKeys && field.value !== field.dataset.shown) return;   // (words being typed stay, also when the translation that arrives has formatting)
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
      const labels = formattingChipLabels(box.parts), nodes = [];
      let depth = 0;   // (round 308: a pair of marks is a faint bracket each, the words between them lightly marked, as on the slide; the tag's name is in the tooltip, never as text)
      const pairs = new Map(), open = [], isPair = at => !/^[↵…]$/.test(labels[at]) && !/\/>$/.test(box.parts[at].raw) && !TRANSLATE_VOID.test(labels[at].replace(/^\//, ''));
      box.parts.forEach((part, at) => {   // (final fixes: only a mark with its closing mark is a pair: an unclosed one marks nothing after it; an empty pair shows no brackets)
        if (!part.tag || !isPair(at)) return;
        if (!/^<\//.test(part.raw)) { open.push(at); return; }
        if (open.length) { const start = open.pop(); pairs.set(start, at); pairs.set(at, start); }
      });
      box.parts.forEach((part, at) => {
        if (!part.tag) {
          const words = document.createTextNode(this.htmlText(part.raw));
          if (!depth) { nodes.push(words); return; }
          const inside = document.createElement('span');
          inside.className = 'trans-inside';
          inside.append(words);
          nodes.push(inside);
          return;
        }
        const chip = document.createElement('span'), closing = /^<\//.test(part.raw), pair = isPair(at), matched = pairs.has(at);
        chip.className = 'trans-tag' + (closing ? ' is-close' : pair ? ' is-open' : '') + (matched && Math.abs(pairs.get(at) - at) === 1 ? ' is-empty' : '');
        chip.contentEditable = 'false';
        chip.dataset.part = String(at);
        chip.textContent = pair ? '' : labels[at];
        chip.title = ui(closing ? 'editor.transMarkEnd' : pair ? 'editor.transMarkStart' : 'editor.transMarkBreak', { name: ui(formattingChipName(labels[at])) });
        chip.setAttribute('aria-label', chip.title);
        if (matched) depth = Math.max(0, depth + (closing ? -1 : 1));
        nodes.push(chip);
      });
      box.replaceChildren(...nodes);
      if (hasKeys) box.focus({ preventScroll: true });   // (the field that had the keyboard is hidden now)
      box.dataset.shown = translation;
    },
    /** The formatting tags of some HTML as one sorted text ("b,/b,span"): two texts with the same marks give the same text. */
    tagKey(html) { return (String(html).match(new RegExp(this.INLINE_TAG_TEST.source, 'gi')) || []).map(tag => tag.replace(/^<(\/?)\s*([a-z]+)[\s\S]*$/i, '$1$2').toLowerCase()).filter(tag => !/^\/?w?br$/.test(tag)).sort().join(','); },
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
      box.contentEditable = plainTextEditable();   // ('true' in a browser without plaintext-only: a paste is made plain below)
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
