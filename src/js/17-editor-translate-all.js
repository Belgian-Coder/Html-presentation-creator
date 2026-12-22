//@ Section 17: translationReview continued: Translate everything with the browser's translator (in the bar with its time, each text in its row as it is done, Stop, per-text errors, one undo step).
//@ inside: const translationReview = { ... } (from 17-editor-translate-review)
//@ uses: aiBaseLanguage, editorLanguages, ui, editor, CONFIG, machineTranslation, downloadWatch, onDeviceAI, deckLanguages, aiFailedText, runStepCounts, countText (from 16-model-helpers, 17-editor-languages, 04-texts, 17-editor-core-editor, 01-config, 17-editor-translate-run, 16-caption-translation, 17-editor-ai, 04b-languages, 17-editor-core)
//@ where: editor-only
    /* ---- Translate with the browser ---- */
    /** Translates rows with the browser's translator into the target language; the translator is asked for first, in this click. `all`: the whole window's run (with progress and Stop). */
    async translate(rows, all) {
      const code = this.target(), box = this.box;
      if (!code || !box) return;
      if (aiBaseLanguage(code) === aiBaseLanguage(editorLanguages.originalCode())) { this.tell(ui('editor.aiSameLanguage')); return; }
      if (!rows.length) { this.tell(ui('editor.transMachineNothing')); return; }
      const bar = box.querySelector('.trans-run-bar'), name = editorLanguages.nameOf(code), id = 'tr-edit-' + code, run = this.run = { rows, all, code };   // (Try again starts a new run: this one then ends quietly)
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
        if (this.run === run) { working(row); progress(ui('editor.transMachineProgress', { slide: slides.indexOf(row.scene) + 1, slides: slides.length, title: titleOf(row.scene) }), at / total, run.moving); run.moving = true; }   // (round 246: no count of texts here: the bar's note has it; round 249: the first one replaces "Starting the translator…" at once)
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
        const looks = all && count && this.target() === code ? this.lookRows(editorLanguages.once(rows.filter(row => row.element.isConnected))).length : 0;   // (round 246: the translations that seem off come first, when the window still shows this language; round 247: counted as Show lists them)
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
      retry.hidden = !stuck || run.code !== this.target();
      retry.textContent = ui('download.retry');
      if (!retry.hidden) this.tell(downloadWatch.note(id));
    },
    /** Try again after a stuck or failed download: the run is started again from this click (the browser needs one for a download). */
    retryDownload() {
      const run = this.run;
      if (!run || run.code !== this.target()) return;   // (another language is shown: never translated into that one)
      machineTranslation.stop();
      this.translate(run.rows.filter(row => row.element.isConnected && /^(missing|outdated)$/.test(this.statusOf(row))), run.all);
    },

