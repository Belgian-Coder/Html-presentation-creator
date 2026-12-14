//@ Section 17: translationReview, the review side of the Translations window: the filter (to translate, to check, changed), per-slide counts and preview, Checked, Translate everything (in the bar with its time, each text in its row as it is done, Stop, per-text errors, one undo step), the glossary, Alt+arrows and Ctrl+Enter.
//@ uses: countText, translateEtaOf, translatePaceOf, translationLookOf, protectForTranslation, glossaryRules, TRANSLATE_PLACEHOLDER, aiDeck, AI_LANGUAGE_ENGLISH, LANGUAGE_NAMES, editor, editorLanguages, editorCanvas, deckLanguages, translationMarks, machineTranslation, glossaryLines, glossaryFromLines, registerMismatch, registerCount, translationHash, aiBaseLanguage, aiFailedText, downloadWatch, CONFIG, ui, onDeviceAI, modelStateView, modelSaysText, localAI, placeTextCaret, runStepCounts (from 17-editor-keys, 17-editor-core-editor, 17-editor-languages, 18-editor-canvas, 04b-languages, 17-editor-translate-run, 17-editor-translate-text, 17-editor-ai, 16-caption-translation, 01-config, 04-texts, 16-model-helpers, 16-on-device-models, 17-editor-ai-local)
//@ where: editor-only
  /* ---- Reviewing translations (the Translations window, editorLanguages.openWindow) ----
     Each row shows its state: To do (no translation), To check (a machine translation nobody checked: translationMarks),
     Changed (the original was edited after it was translated) or Done. The filter shows one kind; each slide heading counts
     them and can show a small picture of the slide in the language being translated. Checked (or Ctrl+Enter in a row) takes
     the mark away; Alt+Up and Alt+Down go to the row before or after. Translate everything (round 245: in the bar, with its time) asks the translator (the browser's, or the local model when it is chosen)
     for every text to do or changed, in one undo step; Stop keeps what is done, a text that fails is listed and the rest goes on.
     The glossary (data-glossary on #deck, one undo step per change) holds words never translated and "from = to" pairs,
     and the way the audience is spoken to (je or u, tu or vous), which the rows check. Round 246, the translation check: a machine translation that seems off
     (translationLookOf: a code such as t0, the same words, still the original language, a length far from the original's) is marked "Look at this one";
     after a run Show lists those first, Ctrl+Enter keeps one and Ctrl+Shift+Enter translates it again. Round 247: such a row also offers Edit and Use the original,
     and a Try again that gets the same words back says so (no undo step). */
  const translationReview = {
    FILTERS: ['all', 'open', 'look', 'missing', 'machine', 'outdated'],
    box: null,          // the Translations window's content while it is open
    failed: new Set(),  // the elements whose translation failed in the last run (marked until the next one)
    message: '',        // the last thing the review said (the status line keeps it beside the count)
    ended: null,        // round 246: the last run's end line: { job, words } (an Undo or Redo after it says the run's texts again)
    looks: new WeakMap(),   // element -> [its original, its translation, the target, why it may be off (translationLookOf) or null]

    /** The window opened: the filter, the tools and the keys. */
    setUp(box) {
      this.box = box;
      this.failed = new Set();
      this.message = '';
      const filter = box.querySelector('.trans-filter');
      filter.replaceChildren(...this.FILTERS.map(name => new Option(ui('editor.transFilter_' + name), name, false, name === editorLanguages.filter)));
      if (!this.FILTERS.includes(editorLanguages.filter)) editorLanguages.filter = 'all';
      box.querySelector('[data-trans="glossary"]').textContent = ui('editor.transGlossary');
      box.querySelector('[data-trans="glossary"]').setAttribute('aria-expanded', 'false');
      box.addEventListener('keydown', event => this.onKey(event));
    },
    /** The window closed: a run in progress stops (what it did so far is kept). */
    closed() { machineTranslation.stop(); this.box = null; },
    /** Says something in the status line and keeps it there while the rows are redrawn. */
    tell(words) { this.message = words; this.ended = null; editorLanguages.say(words); },
    /** Undo or Redo put a snapshot back (editor.restore): when the status line still says a run's end line, it says how many of that run's texts are in the slides now (round 246; round 247: here, not when the line is read). */
    afterRestore() {
      const ended = this.ended;
      if (ended && this.message === ended.words) ended.words = this.message = ui('editor.transMachineNow', { count: machineTranslation.keptOf(ended.job) });
    },
    /** Round 246: why the translation of a row may be off ({ key, values } of translationLookOf), or null; only a machine translation nobody checked is looked at. */
    lookOf(row) {
      const code = this.target();
      if (!code || row.wordless || this.statusOf(row) !== 'machine') return null;
      const original = deckLanguages.readUnit(row.element), translation = deckLanguages.translationOf(row.element, code), known = this.looks.get(row.element);
      if (known && known[0] === original && known[1] === translation && known[2] === code) return known[3];
      const kept = protectForTranslation(original, glossaryRules(machineTranslation.glossary(), code)).text.replace(TRANSLATE_PLACEHOLDER, ' ');   // (names, keys and glossary words stay as they are: a text of only those is right to stay the same)
      const look = aiDeck.worthTranslating(kept) ? translationLookOf(machineTranslation.plainOf(original), machineTranslation.plainOf(translation || ''), editorLanguages.originalCode(), code) : null;
      this.looks.set(row.element, [original, translation, code, look]);
      return look;
    },
    /** Round 246: the rows (of `rows`, else the window's) whose machine translation seems off. */
    lookRows(rows) { return (rows || editorLanguages.rowList).filter(row => this.lookOf(row)); },
    /** The language being translated into. */
    target() { return editorLanguages.target; },
    /** The state of a row in the target language ('done' for a part without words). */
    statusOf(row) { return row.wordless ? 'done' : translationMarks.status(row.element, this.target()); },
    /** The rows still to translate by machine: no translation, or the original changed since. */
    openRows() { return editorLanguages.rowList.filter(row => !row.wordless && /^(missing|outdated)$/.test(this.statusOf(row))); },
    /** Translate everything (round 245: in the bar, beside Show; Stop while it runs), Set up… when the local model is chosen without its files, and the note beside them; hidden without a translator. */
    renderTools() {
      if (!this.box) return;
      const button = this.box.querySelector('[data-trans="machine"]'), setup = this.box.querySelector('[data-trans="setup"]');
      const ready = !!this.target() && editorLanguages.list().length > 0, need = ready ? onDeviceAI.localSetUpNeeded() : '';
      if (ready && onDeviceAI.localPending()) localAI.init().then(() => { if (this.box) this.renderTools(); });   // (round 245: no word on the local model until its kept files are read)
      setup.hidden = !need;
      setup.classList.toggle('is-primary', !!need);   // (round 246: the only way on is the main button)
      setup.textContent = ui('editor.aiSetUpLocal');
      if (!machineTranslation.has() || !ready) { button.hidden = true; this.renderModel(null, need); return; }
      button.hidden = false;
      this.renderModel(button);
      if (machineTranslation.job) { button.textContent = ui('editor.aiCancel'); button.title = ''; return; }
      button.textContent = ui('editor.transMachine');
      button.title = ui('editor.transMachineTip', { name: editorLanguages.nameOf(this.target()) });
    },
    /** Round 247: back from Set up…: the keyboard on Translate everything when it can run, else on Set up… again (once the kept files are read). */
    focusMain() {
      const box = this.box;
      Promise.resolve(onDeviceAI.localPending() ? localAI.init() : null).then(() => requestAnimationFrame(() => {
        if (!box || this.box !== box) return;
        const go = box.querySelector('[data-trans="machine"]'), setup = box.querySelector('[data-trans="setup"]'), main = !go.hidden && !go.disabled ? go : !setup.hidden ? setup : null;
        if (main) main.focus();
      }));
    },
    /** The words of a language for the note: its name in English for the slides' languages a small model knows, else the deck's name of it. */
    languageWord(code) { return AI_LANGUAGE_ENGLISH[aiBaseLanguage(code)] || editorLanguages.nameOf(code) || LANGUAGE_NAMES[code] || code; },
    /** The note beside Translate everything: how many texts are left and about how long they take, then the translator ("English → French with Granite 4.0 1B";
        the browser's Translator with its state, the browser's own answer as its tip; asked once per pair); while a run goes, how far it is. `need`: the local model is not set up (that is said instead). */
    renderModel(button, need) {
      const chip = this.box.querySelector('.trans-model');
      if (!button) { chip.hidden = !need; chip.textContent = need ? ui('editor.transLocalNotSetUp', { reason: need }) : ''; chip.title = ''; return; }
      const source = aiBaseLanguage(editorLanguages.originalCode()), target = aiBaseLanguage(this.target()), want = { source, target }, local = onDeviceAI.usingLocal();
      const pair = ui('editor.transPair', { from: this.languageWord(editorLanguages.originalCode()), to: this.languageWord(this.target()) });
      let model = '', tip = '';
      if (local) model = ui('editor.transModelLocal', { pair, name: (onDeviceAI.modelInfo().name || ui('ai.theLocalModel')).replace(/ /g, '\u00a0') });   // (round 244: the local model chosen translates; round 246: its name on one line)
      else {
        const state = onDeviceAI.known('translator', source, want);
        if (!state) { onDeviceAI.check('translator', source, want).then(() => { if (this.box) this.renderTools(); }); }
        const stateKey = state && state !== 'unavailable' ? modelStateView({ state }).key : '';
        const words = !state ? ui('ai.stateAsking') : state === 'unavailable' ? ui('models.unavailable') : ui(/^models\.download$/.test(stateKey) ? 'editor.transModelDownload' : stateKey);   // ("Needs a one-time download", not "Can be downloaded")
        model = ui('editor.transModel', { pair, state: words });
        tip = state ? modelSaysText(onDeviceAI.browser().name || ui('models.theBrowser'), [{ subject: '', raw: onDeviceAI.raws[onDeviceAI.keyOf('translator', source, want)] }]) : '';
      }
      const run = this.run && machineTranslation.job && this.run.live ? this.run.live : null, left = !run && editorLanguages.rowList.length ? editorLanguages.once(this.openRows()).length : 0;   // (while a run goes, not every row is asked at each text; round 247: counted as the cards count)
      const each = translatePaceOf(run, Date.now(), CONFIG.models[local ? 'translateLocalMs' : 'translateBrowserMs']);   // (a run measures its own pace after a few texts, from the first text done)
      const eta = translateEtaOf(run ? run.total - run.done : left, each);
      const counted = run ? editorLanguages.progress(this.target(), editorLanguages.once(editorLanguages.rowList)) : null;   // (round 246: the same count as the language's card)
      if (run) editorLanguages.renderCard();   // (round 247: the card says it at the same moment)
      const lead = run ? ui('editor.transRunLeft', { done: counted.done, total: counted.total, eta: ui(eta[0], eta[1]) }) : left ? countText(left, 'editor.transLeftOne', 'editor.transLeft', { eta: ui(eta[0], eta[1]) }) : ui('editor.transNoneToDo');
      chip.hidden = false;
      chip.textContent = lead + ' \u00b7 ' + model;
      chip.title = tip;
    },
    /** A row's state on screen: the chip, the line's class, Checked, Translate, and the register warning. */
    decorateRow(line, row) {
      const code = this.target(), status = this.statusOf(row), chip = line.querySelector('.trans-chip');
      line.dataset.status = status;
      line.classList.toggle('is-machine', status === 'machine');
      line.classList.toggle('is-outdated', status === 'outdated');
      line.classList.toggle('is-failed', this.failed.has(row.element));
      chip.textContent = ui({ missing: 'editor.transToDo', machine: 'editor.transMachineChip', outdated: 'editor.transOutdated', done: 'editor.transDone' }[status]);
      chip.title = status === 'machine' ? ui('editor.transMachineChipTip') : status === 'outdated' ? ui('editor.transOutdatedTip') : '';
      const actions = line.querySelector('.trans-actions');
      let approve = actions.querySelector('[data-trans="approve"]'), again = actions.querySelector('[data-trans="row-machine"]');
      if (!approve) {
        approve = document.createElement('button');
        approve.type = 'button';
        approve.dataset.trans = 'approve';
        approve.textContent = ui('editor.transApprove');
        approve.title = ui('editor.transApproveTip');
        actions.prepend(approve);
      }
      approve.hidden = !(status === 'machine' || status === 'outdated');
      let edit = actions.querySelector('[data-trans="edit"]');
      if (!edit) { edit = document.createElement('button'); edit.type = 'button'; edit.dataset.trans = 'edit'; edit.textContent = ui('editor.transEdit'); edit.title = ui('editor.transEditTip'); approve.after(edit); }
      if (!again && machineTranslation.has()) {
        again = document.createElement('button');
        again.type = 'button';
        again.dataset.trans = 'row-machine';
        again.textContent = ui('editor.transMachineOne');
        again.title = ui('editor.transMachineOneTip');
        actions.appendChild(again);
      }
      const look = this.lookOf(row);   // (round 246: a machine translation that seems off: marked, with Keep and Try again)
      if (look) line.dataset.look = look.key; else delete line.dataset.look;
      line.classList.toggle('is-look', !!look);
      approve.textContent = ui(look ? 'editor.transKeep' : 'editor.transApprove');
      edit.hidden = !look;   // (round 247: a translation that seems off: Edit and Use the original beside Keep and Try again)
      const copy = actions.querySelector('[data-trans="copy"]');
      if (copy) { copy.textContent = ui(look ? 'editor.transUseOriginal' : 'editor.transCopy'); copy.title = ui(look ? 'editor.transUseOriginalTip' : 'editor.transCopyTip'); }
      if (again) { again.hidden = row.wordless; again.disabled = !!machineTranslation.job; again.textContent = ui(look ? 'ai.tryAgain' : 'editor.transMachineOne'); }
      let flag = line.querySelector('.trans-look');
      if (look && !flag) { flag = document.createElement('i'); flag.className = 'trans-chip trans-warn trans-look'; line.querySelector('.trans-kind').appendChild(flag); }
      if (flag) { flag.hidden = !look; flag.textContent = look ? ui('editor.transLookChip') + ': ' + ui(look.key, look.values).replace(/^./, first => first.toLowerCase()) : ''; flag.title = look ? ui('editor.transLookTip', { why: ui(look.key, look.values) }) : ''; }
      const register = machineTranslation.glossary().register[code.split('-')[0]], translation = deckLanguages.translationOf(row.element, code);
      let warn = line.querySelector('.trans-register');
      const wrong = !!translation && registerMismatch(translation, code, register);
      if (wrong && !warn) { warn = document.createElement('i'); warn.className = 'trans-chip trans-warn trans-register'; line.querySelector('.trans-kind').appendChild(warn); }
      if (warn) { warn.hidden = !wrong; warn.textContent = ui('editor.transRegisterChip', { want: register || '' }); warn.title = ui('editor.transRegisterTip', { want: register || '' }); }
    },
    /** True when a row passes the filter. */
    shows(line) {
      const status = line.dataset.status || 'done', filter = editorLanguages.filter;
      if (filter === 'open') return status !== 'done' || line.classList.contains('is-failed');
      if (filter === 'look') return status === 'machine' && !!line.dataset.look;
      return filter === 'all' || status === filter;
    },
    /** A slide's heading: room for its counts, and the buttons to preview it and check all of it. */
    decorateSlide(section, slide) {
      const heading = section.querySelector('h4');
      heading.insertAdjacentHTML('beforeend', ' <span class="trans-slide-count"></span><span class="trans-slide-tools"><button type="button" data-trans="approve-slide"></button><button type="button" data-trans="preview" aria-expanded="false"></button></span>');
      section.slide = slide;
      heading.querySelector('[data-trans="preview"]').textContent = ui('editor.transPreview');
      heading.querySelector('[data-trans="approve-slide"]').textContent = ui('editor.transApproveSlide');
      heading.querySelector('[data-trans="approve-slide"]').title = ui('editor.transApproveSlideTip');
    },
    /** A slide's counts ("2 to do · 3 to check · 1 changed"), its Check all button, and its picture again when it is open. */
    countSlide(section) {
      const count = status => section.querySelectorAll('.trans-row[data-status="' + status + '"]').length;
      const looks = section.querySelectorAll('.trans-row[data-status="machine"][data-look]').length;
      const parts = (looks ? [ui('editor.transCountLook', { count: looks })] : []).concat([['missing', 'editor.transCountMissing'], ['machine', 'editor.transCountMachine'], ['outdated', 'editor.transCountOutdated']].filter(([status]) => count(status)).map(([status, key]) => ui(key, { count: count(status) })));
      const counts = section.querySelector('.trans-slide-count');
      if (counts) counts.textContent = parts.join(' · ');
      const approve = section.querySelector('[data-trans="approve-slide"]');
      if (approve) approve.hidden = !(count('machine') + count('outdated'));
      const preview = section.querySelector('.trans-preview');
      if (preview && section.slide && preview.dataset.stamp !== translationHash(section.slide.outerHTML) + this.target()) this.drawPreview(section, preview);
    },
    /** Shows or hides the small picture of a slide in the language being translated. */
    togglePreview(section, button) {
      const open = section.querySelector('.trans-preview');
      button.setAttribute('aria-expanded', String(!open));
      if (open) { open.remove(); return; }
      const holder = document.createElement('div');
      holder.className = 'trans-preview';
      holder.innerHTML = '<div class="editor-thumb still-slide"><div class="editor-thumb-stage"></div></div><button type="button" data-trans="show-slide"></button>';
      holder.querySelector('[data-trans="show-slide"]').textContent = ui('editor.transShowSlide', { name: editorLanguages.nameOf(this.target()) });
      section.querySelector('h4').after(holder);
      this.drawPreview(section, holder);
    },
    /** Draws a slide's picture in the target language (a still copy of the model slide, made with that language shown). */
    drawPreview(section, holder) {
      const stage = holder.querySelector('.editor-thumb-stage'), was = editorLanguages.chosen;
      let copy = null;
      editorLanguages.chosen = this.target();
      try { copy = editorCanvas.stillCopyOf(section.slide, editor.modelAssets()); } finally { editorLanguages.chosen = was; }
      stage.replaceChildren(copy);
      holder.dataset.stamp = translationHash(section.slide.outerHTML) + this.target();
      requestAnimationFrame(() => { const width = holder.querySelector('.editor-thumb').clientWidth; if (width) stage.style.setProperty('--thumb-scale', width / CONFIG.stage.width); });
    },
    /** A button of the review: Translate everything (or Stop), one row's Translate, Checked, Check all, preview, show on the canvas, the glossary. */
    onClick(button, name) {
      const line = button.closest('.trans-row'), row = line ? editorLanguages.rowList[Number(line.dataset.row)] : null, section = button.closest('.trans-slide');
      if (name === 'machine') { if (machineTranslation.job) machineTranslation.stop(); else this.translate(this.openRows(), true); }
      else if (name === 'setup') onDeviceAI.openStatus({ back: { label: ui('editor.transTitle'), open: () => { editorLanguages.openWindow(); this.focusMain(); } } });   // (round 245: the local model chosen without its files: the On-device AI window picks them; round 246: and comes back here)
      else if (name === 'row-machine' && row && !machineTranslation.job) this.translate(editorLanguages.withTwins(row), false);
      else if (name === 'approve' && row) this.approve(editorLanguages.withTwins(row), line);
      else if (name === 'use-original' && row) this.useOriginal(editorLanguages.withTwins(row), line);
      else if (name === 'edit' && line) this.editField(line.querySelector('.trans-field'));
      else if (name === 'approve-slide' && section) this.approve(editorLanguages.rowList.filter(item => item.scene === section.slide), null);
      else if (name === 'preview' && section) this.togglePreview(section, button);
      else if (name === 'show-slide' && section) { const slide = section.slide, code = this.target(); editor.closeDialog(); editorLanguages.use(code); editor.select(slide); }
      else if (name === 'glossary') this.toggleGlossary(button);
      else if (name === 'glossary-save') this.saveGlossary();
      else if (name === 'retry-download') this.retryDownload();
    },
    /** A row's Edit: the keyboard into its field with the caret at the end; a textarea by its selection, the chip field of a formatted row (no setSelectionRange) by a range. */
    editField(field) {
      if (!field) return;
      if (field.matches('textarea')) { field.focus(); field.setSelectionRange(field.value.length, field.value.length); }
      else placeTextCaret(field, Infinity);   // (past its last letter: the end)
    },
    /** A control of the review changed (the register choice); true when it was one. */
    onChange(target) { return !!target.closest('.trans-glossary'); },
    /** Keys in a row: Alt+Down and Alt+Up go to the next or previous row shown, Ctrl+Enter keeps the text, checks it and goes on. */
    onKey(event) {
      const field = event.target;
      if (!field.matches || !field.matches('.trans-row .trans-field')) return;
      const go = step => {
        const fields = Array.from(this.box.querySelectorAll('.trans-row:not([hidden]) .trans-field:not([hidden])')), next = fields[fields.indexOf(field) + step];
        if (next) { next.focus(); next.closest('.trans-row').scrollIntoView({ block: 'nearest' }); }
      };
      if (event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) { event.preventDefault(); go(event.key === 'ArrowDown' ? 1 : -1); return; }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'Enter') {   // (round 246: Ctrl+Shift+Enter translates this text again)
        event.preventDefault();
        const row = editorLanguages.rowList[Number(field.closest('.trans-row').dataset.row)];
        if (row && machineTranslation.has() && !machineTranslation.job) this.translate(editorLanguages.withTwins(row), false);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        const line = field.closest('.trans-row'), row = editorLanguages.rowList[Number(line.dataset.row)];
        if (!row) return;
        const fields = Array.from(this.box.querySelectorAll('.trans-row:not([hidden]) .trans-field:not([hidden])')), next = fields[fields.indexOf(field) + 1];
        editorLanguages.commit(row, field.value, false);
        if (/^(machine|outdated)$/.test(this.statusOf(row))) this.approve([row], line);
        if (next && next.isConnected) { next.focus(); next.closest('.trans-row').scrollIntoView({ block: 'nearest' }); }
      }
    },
    /** Checked: the rows' translations lose their machine mark and belong to the original as it is (one undo step). */
    approve(rows, line) {
      const code = this.target(), todo = rows.filter(row => row.element.isConnected && /^(machine|outdated)$/.test(this.statusOf(row)));
      if (!todo.length) return;
      editor.nextLabel = ui('editor.historyTranslationCheck');
      const next = this.nextField(line);
      try { editor.edit(() => todo.forEach(row => { if (translationMarks.approve(row.element, code)) editor.changedNodes.add(row.scene); })); } finally { editor.nextLabel = null; }
      this.tell(countText(editorLanguages.once(todo).length, 'editor.transApprovedOne', 'editor.transApproved'));   // (round 247: "1 translation"; a group of the same words once)
      this.leaveRow(line, next);
    },
    /** Round 247, Use the original: the rows get the original's words as their translation, checked (one undo step); for a translation that seems off. */
    useOriginal(rows, line) {
      const code = this.target(), todo = rows.filter(row => row.element.isConnected), next = this.nextField(line);
      if (!todo.length) return;
      editor.nextLabel = ui('editor.historyTranslationCopy');
      try { editor.edit(() => todo.forEach(row => { if (editorLanguages.store(row.element, code, deckLanguages.readUnit(row.element))) editor.changedNodes.add(row.scene); })); } finally { editor.nextLabel = null; }
      this.tell(ui('editor.transUsedOriginal'));
      this.leaveRow(line, next);
    },
    /** The text field of the row shown after `line` (null: none), read before a change hides the line. */
    nextField(line) {
      if (!line || !this.box) return null;
      const fields = Array.from(this.box.querySelectorAll('.trans-row:not([hidden]) .trans-field:not([hidden])'));
      return fields[fields.indexOf(line.querySelector('.trans-field')) + 1] || null;
    },
    /** After a row was kept or given the original: when the filter hid it, the keyboard goes on to the next row shown (round 247), else it leaves the field. */
    leaveRow(line, next) {
      if (!line || editorLanguages.filter === 'all') return;
      const here = line.querySelector('.trans-field');
      if (line.isConnected && !line.hidden) { if (here && here === document.activeElement) here.blur(); return; }
      if (next && next.isConnected && !next.closest('.trans-row').hidden) { next.focus(); next.closest('.trans-row').scrollIntoView({ block: 'nearest' }); }
      else { const filter = this.box && this.box.querySelector('.trans-filter'); if (filter) filter.focus(); }
    },

    /* ---- Translate with the browser ---- */
    /** Translates rows with the browser's translator into the target language; the translator is asked for first, in this click. `all`: the whole window's run (with progress and Stop). */
    async translate(rows, all) {
      const code = this.target(), box = this.box;
      if (!code || !box) return;
      if (aiBaseLanguage(code) === aiBaseLanguage(editorLanguages.originalCode())) { this.tell(ui('editor.aiSameLanguage')); return; }
      if (!rows.length) { this.tell(ui('editor.transMachineNothing')); return; }
      const bar = box.querySelector('.trans-run-bar'), name = editorLanguages.nameOf(code), id = 'tr-edit-' + code, run = this.run = { rows, all };   // (Try again starts a new run: this one then ends quietly)
      let said = 0;   // (when the status line last spoke: a run says how far it is at most every few seconds, CONFIG.models.translateSayMs)
      const progress = (words, share, often) => { if (!this.box) return; if (!often || Date.now() - said >= CONFIG.models.translateSayMs) { said = Date.now(); this.tell(words); } bar.hidden = share === undefined; if (share === null) bar.removeAttribute('value'); else if (share !== undefined) bar.value = share; };
      let watch = null;   // (the language pair's download, followed once it starts: a stall or a failure is said in plain words, with Try again)
      const job = machineTranslation.start(code, share => {   // (first: a download needs this click)
        if (!watch) watch = downloadWatch.begin(id, () => this.downloadChanged(id, run));
        watch.progress(share);
        progress(ui('editor.transDownloading', { name, percent: Math.round(share * 100) }), share);
      });
      job.translator.then(() => { if (watch) watch.done(); }, error => { if (watch && watch.current()) { if (error && error.name === 'AbortError') downloadWatch.forget(id); else watch.fail(error); } });
      this.downloadChanged(id, run);
      const slides = Array.from(new Set(rows.map(row => row.scene))), local = onDeviceAI.usingLocal();
      const label = local ? ui('editor.transMachineHistoryLocal', { name, model: onDeviceAI.modelInfo().name || ui('ai.theLocalModel') }) : ui('editor.transMachineHistory', { name });   // (round 246: the local model is named in the undo history)
      const titleOf = scene => scene.getAttribute('data-title') || scene.getAttribute('data-name');   // (round 246: the slide named in the original language while the run writes another)
      const lettersOf = row => machineTranslation.plainOf(deckLanguages.readUnit(row.element)).length || 1;
      run.live = { done: 0, total: rows.length, first: 0, refreshed: 0, charsSince: 0, charsLeft: rows.reduce((sum, row) => sum + lettersOf(row), 0) };   // (round 246: the pace per letter)
      this.failed = new Set();
      if (all && editorLanguages.filter === 'missing') { editorLanguages.filter = 'open'; box.querySelector('.trans-filter').value = 'open'; editorLanguages.filterRows(); }   // (round 245: the texts stay in view as they turn To check)
      this.renderTools();
      box.querySelectorAll('[data-trans="row-machine"]').forEach(button => { button.disabled = true; });
      const working = row => { box.querySelectorAll('.trans-row.is-translating').forEach(line => { line.classList.remove('is-translating'); line.removeAttribute('aria-busy'); }); const line = row && this.lineOf(row); if (line) { line.classList.add('is-translating'); line.setAttribute('aria-busy', 'true'); } };
      progress(ui('editor.transMachineStarting', { name }), null);
      const showStored = row => {   // (round 245: the stored text's own row at once; the whole table, its counts and cards at most once a second (CONFIG.models.translateRefreshMs) and at the end: a long deck stays fast)
        if (!this.box || this.run !== run) return;
        if (Date.now() - run.live.refreshed >= CONFIG.models.translateRefreshMs) { run.live.refreshed = Date.now(); editorLanguages.refresh(true); return; }
        const line = this.lineOf(row), item = line && editorLanguages.rowList[Number(line.dataset.row)];
        if (!item) return;
        editorLanguages.fillRow(line, item);
        editorLanguages.filterRows([line.closest('.trans-slide')], true);
      };
      let stored = 0;   // (texts stored as they came; the end line counts those still in the deck)
      const result = await machineTranslation.run(job, rows, ({ at, total, row }) => {
        if (this.run === run) { working(row); progress(ui('editor.transMachineProgress', { slide: slides.indexOf(row.scene) + 1, slides: slides.length, title: titleOf(row.scene) }), at / total, true); }   // (round 246: no count of texts here: the bar's note has it)
      }, (row, value, original) => {   // (round 245: each text goes into its row as it is done, To check: read it or change it while the rest goes on; the run stays ONE undo step)
        if (machineTranslation.storeLive(job, row, value, original, label)) stored++;
        const letters = lettersOf(row);
        if (!run.live.first) run.live.first = Date.now(); else run.live.charsSince += letters;
        run.live.charsLeft = Math.max(0, run.live.charsLeft - letters);
        run.live.done++;
        showStored(row);
      });
      result.failed.forEach(row => this.failed.add(row.element));   // (marked in the rows until the next run)
      if (stored) editor.renderAll();   // (the canvas once at the end: it may show the language being translated)
      if (!this.box || this.run !== run) return;
      working(null);
      box.querySelectorAll('[data-trans="row-machine"]').forEach(button => { button.disabled = false; });   // (round 247: a row drawn during the run keeps a working Try again after it)
      bar.hidden = true;
      this.downloadChanged(id, run);
      let words;
      if (result.error && downloadWatch.needsRetry(id)) words = downloadWatch.note(id);   // (the download failed: what to try, beside Try again)
      else if (result.error) words = result.error.name === 'AbortError' ? ui('ai.stopped') : /create translator|not supported|unavailable/i.test(String(result.error.message)) ? ui('editor.aiPairUnavailable', { from: editorLanguages.originalName(), to: name }) : aiFailedText(result.error);
      else {
        const count = machineTranslation.keptOf(job);   // (round 245: counted in the deck: an Undo during the run took its texts back and stopped it)
        const steps = runStepCounts(job.steps);   // (round 246: a change made during the run splits it into more undo steps: said, with what the last Ctrl+Z takes back)
        const last = countText(steps[steps.length - 1], 'editor.transLastOne', 'editor.transLast');   // (round 247: "the last 185 texts", "the last text")
        words = result.stopped && job.undone ? ui('editor.transMachineUndone', { count }) : result.stopped && !count ? ui('editor.transMachineStoppedNone') : !result.stopped && steps.length > 1 && count > 1 ? ui('editor.transMachineDoneSteps', { count, name, steps: steps.length, last })
          : !all && !count && job.same && !result.stopped && !result.failed.length ? ui('editor.transMachineSame')   // (round 247: Try again got the same words back: said, no undo step)
          : countText(count, result.stopped ? 'editor.transMachineStoppedOne' : 'editor.transMachineDoneOne', result.stopped ? 'editor.transMachineStopped' : 'editor.transMachineDone', { name });
        if (result.failed.length) words += ' ' + countText(result.failed.length, 'editor.transMachineFailedOne', 'editor.transMachineFailed', { slides: Array.from(new Set(result.failed.map(row => titleOf(row.scene)))).slice(0, 4).join(', ') });
        const looks = all && count ? this.lookRows(editorLanguages.once(rows.filter(row => row.element.isConnected))).length : 0;   // (round 246: the translations that seem off come first; round 247: counted as Show lists them)
        if (looks) { words += ' ' + countText(looks, 'editor.transLookFirstOne', 'editor.transLookFirst'); editorLanguages.filter = 'look'; box.querySelector('.trans-filter').value = 'look'; }
      }
      this.tell(words);
      if (!result.error) this.ended = { job, words };   // (round 246: an Undo or Redo after this line says the run's texts again, afterRestore)
      editorLanguages.refresh();
      if (editorLanguages.filter === 'look') editorLanguages.filterRows();   // (round 246: every slide filtered again, not only the ones that changed)
      this.renderTools();
    },
    /** The line of a row in the window, or null (found by its element: a refresh makes the row list again). */
    lineOf(row) {
      const at = editorLanguages.rowList.findIndex(item => item.element === row.element && item.kind === row.kind);
      return at >= 0 && this.box ? this.box.querySelector('.trans-row[data-row="' + at + '"]') : null;
    },

    /** The language pair's download changed: a stall or a failure shows its note and Try again; going on hides them again. */
    downloadChanged(id, run) {
      if (!this.box || this.run !== run) return;
      const stuck = downloadWatch.needsRetry(id), retry = this.box.querySelector('[data-trans="retry-download"]');
      retry.hidden = !stuck;
      retry.textContent = ui('download.retry');
      if (stuck) this.tell(downloadWatch.note(id));
    },
    /** Try again after a stuck or failed download: the run is started again from this click (the browser needs one for a download). */
    retryDownload() {
      const run = this.run;
      if (!run) return;
      machineTranslation.stop();
      this.translate(run.rows.filter(row => row.element.isConnected && /^(missing|outdated)$/.test(this.statusOf(row))), run.all);
    },

