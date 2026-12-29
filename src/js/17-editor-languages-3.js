//@ Section 17: editorLanguages methods for the Translations window's refresh, CSV and XLIFF files, save one language, third part of 17-editor-languages.
//@ inside: const editorLanguages = { ... } (from 17-editor-languages-2; the object ends here)
//@ uses: outputScope, editor, editorNarration, deckLanguages, showToast, LANGUAGE_NAMES, currentFileName, scenes, translationMarks, translationReview, machineTranslation, splitFormatting, formattingChipLabels, joinFormatting, translateDecode (from 20e-editor-output-scope, 17-editor-core-editor, 17-editor-narration, 17-editor-core, 04b-languages, 03c-interface, 02-state, 17-editor-translate-run, 17-editor-translate-review, 17-editor-translate-text)
//@ where: editor-only
    /** After a change made elsewhere (undo, a typed text, an import): the numbers and the texts that changed. `quiet`: the status line is left alone (a run of Translate everything). */
    refresh(quiet) {
      if (!this.isOpen()) return;
      if (machineTranslation.job) quiet = true;   // (round 246: while Translate everything runs, only the run speaks, at most every few seconds)
      const rows = this.rows();
      if (this.signatureOf(rows) !== this.signature || (!machineTranslation.job && this.twinsSplit(rows))) { this.render(); return; }   // (a run translates twins one by one: looked at when it ends)
      if (this.building && rows.some((row, at) => row.element !== this.drawing[at].element)) { this.render(); return; }   // (undo while the rows are still drawn: the rest would be from the old slides)
      this.rowList = rows;
      const changed = new Set();   // (only the rows whose words, translation or state changed are drawn again: one typed text is one row and its twins)
      this.box.querySelectorAll('.trans-row').forEach(line => { const row = rows[Number(line.dataset.row)]; if (line.dataset.stamp !== this.rowStamp(row)) { this.fillRow(line, row); changed.add(line.closest('.trans-slide')); } });
      this.renderProgress(rows);
      this.filterRows(changed, quiet);
    },
    /** A short text of what a row shows (its words, translation, state, register and failure): the same stamp needs no redraw. */
    rowStamp(row) {
      const code = this.target, register = machineTranslation.glossary().register[code.split('-')[0]] || '';
      return [code, register, translationReview.failed.has(row.element), deckLanguages.readUnit(row.element), deckLanguages.translationOf(row.element, code), row.element.getAttribute(translationMarks.ATTRIBUTE)].join('\u0001');
    },
    /** Only texts not translated yet (the box ticked): the other rows and the slides without a row are hidden. `sections`: only these slides changed (else all); `quiet`: the status line is left for the last call. */
    filterRows(sections, quiet) {
      const box = this.box, within = sections ? Array.from(sections).filter(Boolean) : Array.from(box.querySelectorAll('.trans-slide'));
      within.forEach(section => section.querySelectorAll('.trans-row').forEach(line => { const hide = !translationReview.shows(line); if (line.hidden !== hide) line.hidden = hide; }));
      within.forEach(section => { section.hidden = !section.querySelector('.trans-row:not([hidden])'); translationReview.countSlide(section); });
      translationReview.renderTools();
      if (!quiet) this.say(translationReview.message || ui('editor.transShown', { count: box.querySelectorAll('.trans-row:not([hidden])').length }));   // (the last review message stays until the next one; round 246: alone, without a second count of texts)
    },
    /** Round 247: the rows as the window counts them: a group of rows with the same words (twins, drawn once) counts once, so the cards, the note and the end line say what Show lists. */
    once(rows) { return this.twinFollowers ? rows.filter(row => !this.twinFollowers.has(row.element)) : rows; },
    /** Round 264: the rows of `code` as a person counts them (a group of the same words once), whichever language the window is showing. */
    countedRows(code, rows, part) {
      // (`part`: some of the slides only, which the window's groups do not fit)
      if (!part && code === this.target && this.twinFollowers && this.box) return this.once(rows);   // (window closed: its groups may be stale)
      const gone = new Set([].concat(...this.twinsOf(rows, code).values()).map(row => row.element));
      return rows.filter(row => !gone.has(row.element));
    },
    /** Round 247: a row and the rows with the same words that it stands for (found by element: a refresh makes new row objects). */
    withTwins(row) { const group = this.twinGroups && this.twinGroups.get(row.element); return group ? [row].concat(this.rowList.filter(item => group.includes(item.element))) : [row]; },
    /** A language card's words ("42 of 60 texts (70%), 12 to check") and its share of done, for `rows` (counted once). */
    cardOf(code, rows) {
      const shown = this.countedRows(code, rows), { done, total } = this.progress(code, shown), percent = total ? Math.round(100 * done / total) : 100;
      const machine = shown.filter(row => !row.wordless && translationMarks.status(row.element, code) === 'machine').length;
      const look = machine && code === this.target ? translationReview.lookRows(shown).length : 0;   // (round 246: the translations that seem off, before the rest to check)
      const same = shown.filter(row => this.same(row, code)).length;   // (round 298: copies of the original, said apart)
      return { percent, words: ui(look ? 'editor.transProgressLook' : machine ? 'editor.transProgressMachine' : 'editor.transProgress', { done, total, percent, machine, look }) + (same ? ' \u00b7 ' + ui(same === 1 ? 'editor.transSameOne' : 'editor.transSameCount', { count: same }) : '') };
    },
    /** The progress of each language: its name, a bar and "42 of 60 texts (70%)", and (round 245) how many of them a machine wrote that nobody checked yet ("12 to check"). */
    renderProgress(rows) {
      const list = this.box.querySelector('.trans-progress');
      list.replaceChildren();
      this.list().forEach(entry => {
        const card = this.cardOf(entry.code, rows);
        const item = document.createElement('li');
        item.classList.toggle('is-current', entry.code === this.target);
        item.innerHTML = '<button type="button" data-trans="pick" data-code="' + escapeHtml(entry.code) + '" aria-pressed="' + (entry.code === this.target) + '"><b></b><i class="trans-meter" style="--p:' + card.percent + '%"></i><span></span></button>';
        item.querySelector('b').textContent = entry.name;
        item.querySelector('span').textContent = card.words;
        list.appendChild(item);
      });
    },
    /** Round 247: the card of the language being translated drawn again (while a run goes, with the note beside Translate everything: both say the same count). */
    renderCard(code) {
      const button = this.box && this.box.querySelector('[data-trans="pick"][data-code="' + CSS.escape(code) + '"]');
      if (!button) return;
      const card = this.cardOf(code, this.rowList);
      button.querySelector('.trans-meter').style.setProperty('--p', card.percent + '%');
      if (button.querySelector('span').textContent !== card.words) button.querySelector('span').textContent = card.words;
    },
    /** The status line of the Translations window. */
    say(words) { const line = this.box && this.box.querySelector('.trans-status'); if (line) line.textContent = words; },
    /** Closes the More list. */
    closeIoMenu() {
      const menu = this.box && this.box.querySelector('.trans-io-menu'), button = this.box && this.box.querySelector('[data-trans="io-menu"]');
      if (menu) menu.hidden = true;
      if (button) button.setAttribute('aria-expanded', 'false');
    },
    /** A button in the Translations window. */
    onClick(event) {
      const button = event.target.closest && event.target.closest('[data-trans]');
      if (!button || button.type === 'checkbox') return;
      const box = this.box, name = button.dataset.trans;
      if (name === 'io-menu') { const menu = box.querySelector('.trans-io-menu'); menu.hidden = !menu.hidden; button.setAttribute('aria-expanded', String(!menu.hidden)); return; }
      this.closeIoMenu();   // (a press on any other button closes the More list)
      if (name === 'add') this.showAdd();
      else if (name === 'add-cancel') box.querySelector('.trans-add').hidden = true;
      else if (name === 'add-ok') {
        if (this.addLanguage(box.querySelector('.trans-code').value, box.querySelector('.trans-name').value)) {
          box.querySelector('.trans-code').value = box.querySelector('.trans-name').value = '';
          box.querySelector('.trans-add').hidden = true;
        }
      }
      else if (name === 'pick') { const glossary = this.box.querySelector('.trans-glossary'); if (glossary) glossary.hidden = true; this.box.querySelector('[data-trans="glossary"]')?.setAttribute('aria-expanded', 'false'); this.target = button.dataset.code; this.signature = ''; this.render(); }   // (its words are the other language's)
      else if (name === 'remove') this.removeLanguage(this.target);
      else if (name === 'next-todo') this.nextTodo();
      else if (name === 'copy' && button.closest('.trans-row').dataset.look) translationReview.onClick(button, 'use-original');   // (round 247: a translation that seems off: the original's words, checked)
      else if (name === 'copy') { const row = this.rowList[Number(button.closest('.trans-row').dataset.row)]; if (row) this.commit(row, this.toText(row.kind, deckLanguages.readUnit(row.element)), true); }
      else if (name === 'copy-empty') this.copyEmpty();
      else if (name === 'csv') this.exportFile('csv');
      else if (name === 'xliff') this.exportFile('xliff');
      else if (name === 'import') editorCanvas.pickFile('.csv,.xlf,.xliff,.txt,text/csv,application/xml,text/xml', file => file.arrayBuffer().then(bytes => this.importText(this.textOfFile(bytes), file.name)).catch(() => showToast(ui('editor.transImportBad'))));
      else translationReview.onClick(button, name, event);
    },
    /** A field in the Translations window changed: the "only missing" filter, or a translation. */
    onChange(event) {
      const target = event.target;
      if (target.matches('[data-trans="filter"]')) { this.filter = target.value; translationReview.message = ''; this.filterRows(); return; }
      if (translationReview.onChange(target)) return;
      if (target.matches('.trans-row textarea')) { const row = this.rowList[Number(target.closest('.trans-row').dataset.row)]; target.dataset.shown = target.value; if (row) this.commit(row, target.value, false); }
    },
    /** A translation typed (or copied) in a row: one undo step. */
    commit(row, text, copied) {
      if (row.kind === 'xmp' && !copied) return this.commitXmp(row, text);
      if (!row.element.isConnected || !this.target) return;
      const notes = row.kind === 'notes', before = deckLanguages.translationOf(row.element, this.target) || '';
      if (notes && !copied && before && this.sameNotes(before, text)) return;   // (Ctrl+Enter with no word changed: the notes stay as they are)
      if (this.target.split('-')[0] === 'fr' && !copied) text = row.kind === 'text' ? frenchTypographyHtml(text) : frenchTypography(text);   // (French spacing and apostrophes, as on the slide)
      const was = this.shownTranslation(row), twins = this.withTwins(row).slice(1).filter(twin => twin.element.isConnected && this.shownTranslation(twin) === was);   // (the same words elsewhere: the same translation)
      const words = kind => kind !== 'text' && twins.length && this.INLINE_TAG_TEST.test(text) ? translateDecode(text.replace(/<br\b[^>]*>/gi, ' ').replace(new RegExp(this.INLINE_TAG_TEST.source, 'gi'), '')) : text;   // (a title twin of a formatted heading: the words, no tags)
      const value = copied ? deckLanguages.readUnit(row.element) : !notes ? this.fromText(row.kind, words(row.kind)) : this.notesValue(before, text);   // (a copy is the original as stored: a literal "<b>" stays one; notes keep their formatting)
      if (before === value || (value && this.sameHtml(before, value))) return;
      editor.nextLabel = ui(copied ? 'editor.historyTranslationCopy' : 'editor.historyTranslation');
      try {
        editor.edit(() => { this.store(row.element, this.target, value); twins.forEach(twin => { if (this.store(twin.element, this.target, copied && twin.kind === row.kind ? value : this.fromText(twin.kind, words(twin.kind)))) editor.changedNodes.add(twin.scene); }); }, { node: row.element });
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
      const count = this.once(todo).length;
      this.say(ui(count === 1 ? 'editor.transCopiedOne' : 'editor.transCopied', { count }));
    },

    /* ---- Export and import: CSV and XLIFF ---- */
    /** The rows for a file: { slide, id, kind, original, translation }, the words as a person reads them. */
    fileRows() {
      return this.rowList.map(row => ({ slide: row.scene.getAttribute('data-name'), id: row.id, kind: row.kind, original: this.toText(row.kind, deckLanguages.readUnit(row.element)),
        translation: (value => value === null ? '' : this.toText(row.kind, value))(deckLanguages.translationOf(row.element, this.target)) }));
    },
    /** One CSV cell: the text in double quotes. Words a spreadsheet would run as a formula (= + - @) get a ' in front, which the import takes off again; a plain number stays. */
    csvCell(text) {
      const words = String(text), guard = /^'*[=+\-@\t\r]/.test(words) && !/^[+\-]\s*\d[\d.,\s]*%?$/.test(words);
      return '"' + (guard ? "'" : '') + words.replace(/"/g, '""') + '"';
    },
    /** Text safe inside XML (a vertical tab or form feed becomes a space; other characters XML cannot hold go). */
    xmlText(text) { return String(text).replace(/[\x0B\x0C]/g, ' ').replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); },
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
      const guarded = cell => /^'*[=+\-@\t\r]/.test(cell) && !/^[+\-]\s*\d[\d.,\s]*%?$/.test(cell);   // (the ' that csvCell put in front comes off)
      return rows.filter(line => line.some(value => value.trim())).map(line => line.map(value => (value[0] === "'" && guarded(value.slice(1)) ? value.slice(1) : value)));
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
          return { id, slide: id.split('#')[0], kind: unit.getAttribute('resname') || '', original: source ? source.textContent : undefined, text: target ? target.textContent : '' };
        }) };
      }
      const table = this.parseCsv(text);
      if (table.length < 2) return null;
      const header = table[0].map(cell => cell.trim().toLowerCase());
      const column = name => header.indexOf(name);
      const known = this.list().map(entry => entry.code);
      const idColumn = column('id'), slideColumn = column('slide'), originalColumn = column('original');
      const codes = header.map(cell => cell.replace(/_/g, '-'));   // (pt_BR is pt-br)
      const spare = index => index !== idColumn && !['slide', 'kind', 'original'].includes(header[index]);   // (the "id" column of ids is not Indonesian)
      let at = codes.findIndex((cell, index) => spare(index) && known.includes(cell));
      if (at < 0) at = column('translation');
      if (at < 0) at = codes.findIndex((cell, index) => spare(index) && deckLanguages.PATTERN.test(cell) && hasOwn(LANGUAGE_NAMES, cell.split('-')[0]));   // (a language this deck lacks, with a column after it)
      if (at < 0 && spare(header.length - 1)) at = header.length - 1;   // (never the originals or the ids as the translation)
      if (at < 0 || (idColumn < 0 && originalColumn < 0)) return null;
      // the language a column names, even when this deck does not have it (the code of an export; not the words id or translation)
      const named = known.includes(codes[at]) ? codes[at] : (at > 0 && at !== idColumn && deckLanguages.PATTERN.test(codes[at]) ? codes[at] : '');
      return { code: named, entries: table.slice(1).map(line => {
        const id = idColumn >= 0 ? (line[idColumn] || '').trim() : '';
        return { id, slide: slideColumn >= 0 ? (line[slideColumn] || '').trim() : id.split('#')[0], kind: header.includes('kind') ? (line[column('kind')] || '').trim() : '', original: originalColumn >= 0 ? line[originalColumn] : undefined, text: line[at] || '' };
      }) };
    },
    /** The text of a translation file: UTF-16 by its mark, else UTF-8, else the Windows code page (Excel's plain "CSV"). */
    textOfFile(bytes) {
      const mark = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
      return mark[0] === 0xFF && mark[1] === 0xFE ? new TextDecoder('utf-16le').decode(bytes) : mark[0] === 0xFE && mark[1] === 0xFF ? new TextDecoder('utf-16be').decode(bytes) : dataDecode(bytes);
    },
    /** A file read: each entry goes to the text it names (its id, when the original is still the same, else the same original on that slide). One undo step. */
    importText(text, fileName) {
      const data = this.markLiterals(this.readFile(text));
      if (!data) { showToast(ui('editor.transImportBad')); return; }
      let code = this.target;
      const near = data.code ? this.list().filter(entry => entry.code.split('-')[0] === data.code.split('-')[0]) : [];   // (nl-BE and nl-NL side by side: the exact one first, then the one shown)
      const named = near.find(entry => entry.code === data.code) || near.find(entry => entry.code === this.target) || near[0];
      if (data.code && !named) { const words = ui('editor.transImportLanguage', { code: data.code }); this.say(words); showToast(words); return; }   // (its language is not in this presentation: never into another one)
      if (named) {
        if (named.code !== this.target && !askToConfirm(ui('editor.transImportOther', { file: named.name, shown: this.nameOf(this.target) }))) return;
        code = named.code;
      }
      if (!code) return;
      const rows = this.rows(), used = new Set(), changes = [];
      let skipped = 0, same = 0;
      data.entries.forEach(entry => {
        const matches = row => !used.has(row) && (!entry.kind || entry.kind === row.kind) && (entry.original === undefined || this.sameWords(this.toText(row.kind, deckLanguages.readUnit(row.element)), entry.original));
        const row = rows.find(item => item.id === entry.id && matches(item)) || rows.find(item => (!entry.slide || item.scene.getAttribute('data-name') === entry.slide) && entry.original !== undefined && matches(item));
        if (!row) { skipped++; return; }
        used.add(row);
        if (!String(entry.text).trim()) return;   // (no words: what is there stays)
        const before = deckLanguages.translationOf(row.element, code) || '';
        const value = row.kind === 'notes' && before ? this.notesValue(before, entry.text) : this.fromText(row.kind, entry.text);
        if (!value) return;
        const unchanged = ['title', 'alt', 'note'].includes(row.kind)
          ? this.fromText(row.kind, before) === value
          : before === value || (before && (this.sameShown(before, value) || this.sameShown(this.cleanHtml(before), value)));
        if (unchanged) { same++; return; }
        changes.push([row, value]);
      });
      if (!changes.length) { const words = ui(skipped ? 'editor.transImported' : same ? 'editor.transUpToDate' : 'editor.transImportNothing', { count: 0, skipped, same }); this.say(words); showToast(words); return; }
      this.target = code;
      editor.nextLabel = ui('editor.historyTranslationImport');
      const joins = ([row, value]) => (row.kind === 'title' && !this.sameWords(deckLanguages.translationOf(row.element, code) || '', value) ? 1 : 0);
      changes.sort((a, b) => joins(a) - joins(b));   // (titles that change only their spaces first: a slide that joins the chapter then takes the new spelling)
      try { editor.edit(() => changes.forEach(([row, value]) => { this.store(row.element, code, value); editor.changedNodes.add(row.scene); })); } finally { editor.nextLabel = null; }
      const words = ui('editor.transImported', { count: changes.length, skipped, same });
      this.say(words);
      showToast(words);
    },

    /* ---- Save one language… ---- */
    /** A window to save a copy with one language written into the HTML (the other languages left out). */
    /** { done, total } of the texts a copy in `code` holds: a talk version's copy, those of its slides only. */
    unfinished(code) {
      const scope = outputScope.serializeScope(outputScope.current()), kept = scope && new Set(scope.names), rows = this.rows();
      return this.progress(code, this.countedRows(code, kept ? rows.filter(row => kept.has(row.scene.getAttribute('data-name'))) : rows, !!kept));
    },
    openSaveOne() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('editor.saveOneTitle'), { icon: 'globe' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note"></p><label class="editor-field"><span class="saveone-language-label"></span><select class="saveone-language"></select></label>' +
        '<label class="editor-check"><input type="checkbox" class="saveone-view"><span class="saveone-view-label"></span></label>' +
        '<p class="editor-note saveone-unfinished" role="status" hidden><span></span> <button type="button" class="saveone-translate"></button></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary saveone-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), select = box.querySelector('.saveone-language'), view = box.querySelector('.saveone-view');
      box.querySelector('.editor-note').textContent = ui('editor.saveOneNote');
      box.querySelector('.saveone-language-label').textContent = ui('editor.saveOneChoose');
      box.querySelector('.saveone-view-label').textContent = ui('editor.saveOneViewOnly');
      select.replaceChildren(new Option(ui('editor.langOriginal', { name: this.originalName() }), ''), ...this.list().map(entry => new Option(entry.name, entry.code)));
      select.value = this.code();
      view.checked = true;
      box.querySelector('.saveone-go').textContent = ui('editor.saveOneGo');
      editorCopyReceipt.place(box, box.querySelector('.editor-buttons'), () => this.saveOneOptions(select.value, view.checked));   // (round 249: what leaves with this copy)
      const warn = box.querySelector('.saveone-unfinished');
      const showUnfinished = () => {   // texts still without a translation stay in the original: said before the copy is written, with a way to finish them
        const code = select.value, { done, total } = code ? this.unfinished(code) : { done: 0, total: 0 };
        warn.hidden = !code || done >= total;
        warn.querySelector('span').textContent = ui('editor.saveOneUnfinished', { count: total - done, total });
        warn.querySelector('button').textContent = ui('editor.saveOneTranslateFirst');
      };
      warn.querySelector('button').addEventListener('click', () => { editor.closeDialog(); this.openWindow(false, select.value); });
      [select, view].forEach(control => control.addEventListener('change', () => editorCopyReceipt.refresh(box)));
      select.addEventListener('change', showUnfinished);
      showUnfinished();
      box.querySelector('.saveone-go').addEventListener('click', () => {
        const code = select.value, viewOnly = view.checked;
        editor.closeDialog();
        this.saveOne(code, viewOnly);
      });
    },
    /** Writes the copy (P-nl.html, view only P-nl-view.html): the slides in `code` ('' the original), no other language, as a new file (with its own deck id); view only: also no presenter view or notes. */
    async saveOne(code, viewOnly) {
      editorCanvas.finishTyping();
      if (!viewOnly && !editorNarration.beforeSave()) return;
      const name = exportStem(outputScope.current().route) + '-' + (code || this.originalCode()) + (viewOnly ? '-view' : '') + '.html';   // (the view-only copy and the editable one never share a name; round 304: a version's name after the file's)
      await editor.writeNewFile(name, editor.serialize(this.saveOneOptions(code, viewOnly)), viewOnly);
    },
    /** The serialize options of Save one language…: the slides in `code` ('' the original) as a new file; view only: no editor, presenter view or notes either. */
    saveOneOptions(code, viewOnly) { return Object.assign({ newFile: true, language: code || this.originalCode(), scope: outputScope.serializeScope(outputScope.current()) }, viewOnly ? { withoutEditor: true, withoutPresenter: true, withoutNotes: true } : {}); },   // (round 304: the outputs' slides)
  };

