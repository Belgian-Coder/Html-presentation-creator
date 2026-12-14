//@ Section 17: translationReview, the review side of the Translations window: the filter (to translate, to check, changed), per-slide counts and preview, Checked, Translate what is left with the browser (progress, Stop, per-text errors, one undo step), the glossary, Alt+arrows and Ctrl+Enter.
//@ uses: editor, editorLanguages, editorCanvas, deckLanguages, translationMarks, machineTranslation, glossaryLines, glossaryFromLines, registerMismatch, registerCount, translationHash, aiBaseLanguage, aiFailedText, downloadWatch, CONFIG, ui, onDeviceAI, modelStateView, modelSaysText (from 17-editor-core-editor, 17-editor-languages, 18-editor-canvas, 04b-languages, 17-editor-translate-run, 17-editor-translate-text, 17-editor-ai, 16-caption-translation, 01-config, 04-texts, 16-model-helpers, 16-on-device-models)
//@ where: editor-only
  /* ---- Reviewing translations (the Translations window, editorLanguages.openWindow) ----
     Each row shows its state: To do (no translation), To check (a machine translation nobody checked: translationMarks),
     Changed (the original was edited after it was translated) or Done. The filter shows one kind; each slide heading counts
     them and can show a small picture of the slide in the language being translated. Checked (or Ctrl+Enter in a row) takes
     the mark away; Alt+Up and Alt+Down go to the row before or after. Translate what is left asks the browser's translator
     for every text to do or changed, in one undo step; Stop keeps what is done, a text that fails is listed and the rest goes on.
     The glossary (data-glossary on #deck, one undo step per change) holds words never translated and "from = to" pairs,
     and the way the audience is spoken to (je or u, tu or vous), which the rows check. */
  const translationReview = {
    FILTERS: ['all', 'open', 'missing', 'machine', 'outdated'],
    box: null,          // the Translations window's content while it is open
    failed: new Set(),  // the elements whose translation failed in the last run (marked until the next one)
    message: '',        // the last thing the review said (the status line keeps it beside the count)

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
    tell(words) { this.message = words; editorLanguages.say(words); },
    /** The language being translated into. */
    target() { return editorLanguages.target; },
    /** The state of a row in the target language ('done' for a part without words). */
    statusOf(row) { return row.wordless ? 'done' : translationMarks.status(row.element, this.target()); },
    /** The rows still to translate by machine: no translation, or the original changed since. */
    openRows() { return editorLanguages.rowList.filter(row => !row.wordless && /^(missing|outdated)$/.test(this.statusOf(row))); },
    /** The Translate what is left button: its words (with the count), hidden without a translator. */
    renderTools() {
      if (!this.box) return;
      const button = this.box.querySelector('[data-trans="machine"]');
      if (!machineTranslation.has() || !this.target() || !editorLanguages.list().length) { button.hidden = true; this.renderModel(null); return; }
      this.renderModel(button);
      if (machineTranslation.job) { button.textContent = ui('editor.aiCancel'); return; }
      const count = editorLanguages.rowList.length ? this.openRows().length : 0;
      button.textContent = ui('editor.transMachine', { count });
      button.title = ui('editor.transMachineTip', { name: editorLanguages.nameOf(this.target()) });
    },
    /** The translator's state for the pair next to the button ("Translator nl → fr: Can be downloaded", the browser's own answer as its tip); the browser is asked once per pair. */
    renderModel(button) {
      let chip = this.box.querySelector('.trans-model');
      if (!button) { if (chip) chip.hidden = true; return; }
      if (!chip) { chip = document.createElement('small'); chip.className = 'trans-model'; button.after(chip); }
      const source = aiBaseLanguage(editorLanguages.originalCode()), target = aiBaseLanguage(this.target()), want = { source, target };
      if (onDeviceAI.usingLocal()) { chip.hidden = false; chip.textContent = ui('editor.transModelLocal', { pair: source + ' \u2192 ' + target, name: onDeviceAI.modelInfo().name || ui('ai.providerLocal') }); chip.title = ''; return; }   // (round 244: the local model chosen translates)
      const state = onDeviceAI.known('translator', source, want);
      if (!state) { onDeviceAI.check('translator', source, want).then(() => { if (this.box) this.renderModel(this.box.querySelector('[data-trans="machine"]')); }); }
      const stateKey = state && state !== 'unavailable' ? modelStateView({ state }).key : '';
      const words = !state ? ui('ai.stateAsking') : state === 'unavailable' ? ui('models.unavailable') : ui(/^models\.download$/.test(stateKey) ? 'editor.transModelDownload' : stateKey);   // ("Needs a one-time download", not "Can be downloaded")
      chip.hidden = false;
      chip.textContent = ui('editor.transModel', { pair: source + ' \u2192 ' + target, state: words });
      chip.title = state ? modelSaysText(onDeviceAI.browser().name || ui('models.theBrowser'), [{ subject: '', raw: onDeviceAI.raws[onDeviceAI.keyOf('translator', source, want)] }]) : '';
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
      if (!again && machineTranslation.has()) {
        again = document.createElement('button');
        again.type = 'button';
        again.dataset.trans = 'row-machine';
        again.textContent = ui('editor.transMachineOne');
        again.title = ui('editor.transMachineOneTip');
        actions.appendChild(again);
      }
      if (again) { again.hidden = row.wordless; again.disabled = !!machineTranslation.job; }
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
      const parts = [['missing', 'editor.transCountMissing'], ['machine', 'editor.transCountMachine'], ['outdated', 'editor.transCountOutdated']].filter(([status]) => count(status)).map(([status, key]) => ui(key, { count: count(status) }));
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
    /** A button of the review: Translate what is left (or Stop), one row's Translate, Checked, Check all, preview, show on the canvas, the glossary. */
    onClick(button, name) {
      const line = button.closest('.trans-row'), row = line ? editorLanguages.rowList[Number(line.dataset.row)] : null, section = button.closest('.trans-slide');
      if (name === 'machine') { if (machineTranslation.job) machineTranslation.stop(); else this.translate(this.openRows(), true); }
      else if (name === 'row-machine' && row && !machineTranslation.job) this.translate([row].concat(((editorLanguages.twins && editorLanguages.twins.get(row)) || [])), false);
      else if (name === 'approve' && row) this.approve([row].concat(((editorLanguages.twins && editorLanguages.twins.get(row)) || [])), line);
      else if (name === 'approve-slide' && section) this.approve(editorLanguages.rowList.filter(item => item.scene === section.slide), null);
      else if (name === 'preview' && section) this.togglePreview(section, button);
      else if (name === 'show-slide' && section) { const slide = section.slide, code = this.target(); editor.closeDialog(); editorLanguages.use(code); editor.select(slide); }
      else if (name === 'glossary') this.toggleGlossary(button);
      else if (name === 'glossary-save') this.saveGlossary();
      else if (name === 'retry-download') this.retryDownload();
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
      try { editor.edit(() => todo.forEach(row => { if (translationMarks.approve(row.element, code)) editor.changedNodes.add(row.scene); })); } finally { editor.nextLabel = null; }
      this.tell(ui('editor.transApproved', { count: todo.length }));
      if (line && editorLanguages.filter !== 'all') { const field = line.querySelector('.trans-field'); if (field) field.blur(); }
    },

    /* ---- Translate with the browser ---- */
    /** Translates rows with the browser's translator into the target language; the translator is asked for first, in this click. `all`: the whole window's run (with progress and Stop). */
    async translate(rows, all) {
      const code = this.target(), box = this.box;
      if (!code || !box) return;
      if (aiBaseLanguage(code) === aiBaseLanguage(editorLanguages.originalCode())) { this.tell(ui('editor.aiSameLanguage')); return; }
      if (!rows.length) { this.tell(ui('editor.transMachineNothing')); return; }
      const bar = box.querySelector('.trans-run-bar'), name = editorLanguages.nameOf(code), id = 'tr-edit-' + code, run = this.run = { rows, all };   // (Try again starts a new run: this one then ends quietly)
      const progress = (words, share) => { if (!this.box) return; this.tell(words); bar.hidden = share === undefined; if (share === null) bar.removeAttribute('value'); else if (share !== undefined) bar.value = share; };
      let watch = null;   // (the language pair's download, followed once it starts: a stall or a failure is said in plain words, with Try again)
      const job = machineTranslation.start(code, share => {   // (first: a download needs this click)
        if (!watch) watch = downloadWatch.begin(id, () => this.downloadChanged(id, run));
        watch.progress(share);
        progress(ui('editor.transDownloading', { name, percent: Math.round(share * 100) }), share);
      });
      job.translator.then(() => { if (watch) watch.done(); }, error => { if (watch && watch.current()) { if (error && error.name === 'AbortError') downloadWatch.forget(id); else watch.fail(error); } });
      this.downloadChanged(id, run);
      this.failed = new Set();
      this.renderTools();
      box.querySelectorAll('[data-trans="row-machine"]').forEach(button => { button.disabled = true; });
      const slides = Array.from(new Set(rows.map(row => row.scene)));
      progress(ui('editor.transMachineStarting', { name }), null);
      const result = await machineTranslation.run(job, rows, ({ at, total, row }) => progress(ui('editor.transMachineProgress', { slide: slides.indexOf(row.scene) + 1, slides: slides.length, at: at + 1, total, title: editorLanguages.titleOf(row.scene) || row.scene.getAttribute('data-name') }), at / total));
      result.failed.forEach(row => this.failed.add(row.element));   // (marked in the rows until the next run)
      const count = machineTranslation.store(code, result.done, ui('editor.transMachineHistory', { name }));
      if (!this.box || this.run !== run) return;
      bar.hidden = true;
      this.downloadChanged(id, run);
      let words;
      if (result.error && downloadWatch.needsRetry(id)) words = downloadWatch.note(id);   // (the download failed: what to try, beside Try again)
      else if (result.error) words = result.error.name === 'AbortError' ? ui('ai.stopped') : /create translator|not supported|unavailable/i.test(String(result.error.message)) ? ui('editor.aiPairUnavailable', { from: editorLanguages.originalName(), to: name }) : aiFailedText(result.error);
      else {
        words = ui(result.stopped ? 'editor.transMachineStopped' : 'editor.transMachineDone', { count, name });
        if (result.failed.length) words += ' ' + ui('editor.transMachineFailed', { count: result.failed.length, slides: Array.from(new Set(result.failed.map(row => editorLanguages.titleOf(row.scene) || row.scene.getAttribute('data-name')))).slice(0, 4).join(', ') });
      }
      this.tell(words);
      editorLanguages.refresh();
      this.renderTools();
      if (all && count && editorLanguages.filter === 'missing') { editorLanguages.filter = 'open'; box.querySelector('.trans-filter').value = 'open'; editorLanguages.filterRows(); }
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

    /* ---- The glossary ---- */
    /** Shows or hides the glossary under the bar: its words for the target language and the register. */
    toggleGlossary(button) {
      const panel = this.box.querySelector('.trans-glossary');
      panel.hidden = !panel.hidden;
      button.setAttribute('aria-expanded', String(!panel.hidden));
      if (panel.hidden) return;
      const code = this.target(), base = code.split('-')[0], glossary = machineTranslation.glossary(), name = editorLanguages.nameOf(code);
      const choices = { nl: ['je', 'u'], fr: ['vous', 'tu'] }[base];
      panel.innerHTML = '<p class="editor-note"></p><label class="trans-pick trans-glossary-words"><span></span><textarea rows="6" spellcheck="false"></textarea></label>' +
        (choices ? '<label class="trans-pick trans-glossary-register"><span></span><select></select></label><p class="editor-note trans-register-note"></p>' : '') +
        '<div class="editor-buttons"><button type="button" class="is-primary" data-trans="glossary-save"></button></div>';
      panel.querySelector('.editor-note').textContent = ui('editor.transGlossaryIntro', { name });
      panel.querySelector('.trans-glossary-words span').textContent = ui('editor.transGlossaryWords', { name });
      panel.querySelector('textarea').value = glossaryLines(glossary, base);
      panel.querySelector('textarea').placeholder = ui('editor.transGlossaryExample');
      panel.querySelector('[data-trans="glossary-save"]').textContent = ui('editor.transGlossarySave');
      if (choices) {
        panel.querySelector('.trans-glossary-register span').textContent = ui('editor.transRegister');
        panel.querySelector('.trans-glossary-register select').replaceChildren(new Option(ui('editor.transRegisterAny'), ''), ...choices.map(word => new Option(ui('editor.transRegister_' + word), word, false, glossary.register[base] === word)));
        const counts = editorLanguages.rowList.reduce((sum, row) => { const value = deckLanguages.translationOf(row.element, code), found = value ? registerCount(value, code) : { informal: 0, formal: 0 }; return { informal: sum.informal + (found.informal ? 1 : 0), formal: sum.formal + (found.formal ? 1 : 0) }; }, { informal: 0, formal: 0 });
        panel.querySelector('.trans-register-note').textContent = ui('editor.transRegisterSeen_' + base, { informal: counts.informal, formal: counts.formal });
      }
      panel.querySelector('textarea').focus();
    },
    /** Keeps what the glossary panel says (one undo step), then redraws the rows (the register check). */
    saveGlossary() {
      const panel = this.box.querySelector('.trans-glossary'), base = this.target().split('-')[0];
      const glossary = glossaryFromLines(machineTranslation.glossary(), base, panel.querySelector('textarea').value), register = panel.querySelector('.trans-glossary-register select');
      if (register) { if (register.value) glossary.register[base] = register.value; else delete glossary.register[base]; }
      const changed = machineTranslation.writeGlossary(glossary, ui('editor.historyGlossary'));
      this.tell(ui(changed ? 'editor.transGlossarySaved' : 'editor.transGlossarySame'));
      editorLanguages.refresh();
    },
  };
