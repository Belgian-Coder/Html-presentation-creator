//@ Section 20e: editorTranscripts, the editor's part of Keep a transcript: Keep in the file (data-transcripts on #deck, one undo step) and Captions for the narration (each narrated slide's captions from its lines, one undo step); commands transcripts and export-transcript.
//@ uses: editor, exportStem, transcriptKeeper, transcriptVisits, transcriptForSlide, transcriptTextIn, mergeTranscriptLines, mediaCaptions, addAsset, writeAssetsOf, hasOwn, parseJsonOr, deckLanguages, editorLanguages, captionBase, showToast, ui (from 17-editor-core-editor, 17-editor-core, 16-transcript-keeper, 16-transcript-helpers, 07-components-media, 15-images, 03-helpers, 04b-languages, 17-editor-languages, 03c-interface, 04-texts, 03-helpers-data)
//@ where: editor-only
  /* ---- The editor's part of Keep a transcript ----
     The Transcripts window (transcriptKeeper.openList, shared) shows two more buttons in the editor: Keep in the file (or Remove from the file) writes
     the transcript into data-transcripts on #deck as JSON [{ id, at, lang, title, ms, marks, lines: [{ start, end, name, step, text, tr }] }]; copies for the
     audience, for review and narrated copies never carry it (COPY_POLICY). Captions for the narration gives every narrated slide that has no captions in a
     language the words said on it (its first visit, timed from when it came, squeezed into the narration's length): a start to correct in Slide › Narration. */
  const editorTranscripts = {
    /** The editor's #deck. */
    holder() { return editor.model.getElementById('deck'); },
    /** The start of the exported files' names: the one of every export (exportStem). */
    stem() { return exportStem(); },
    /** The transcripts kept in the editor's file, as written. */
    list() { const list = parseJsonOr(this.holder().getAttribute('data-transcripts'), []); return Array.isArray(list) ? list : []; },
    /** Runs `work()` on the model as ONE undo step named `labelKey`; false when the model is busy. */
    async change(labelKey, work) {
      const free = await editor.whenModelFree();
      if (!free) { showToast(ui('editor.narrationBusy')); return false; }
      editor.nextLabel = ui(labelKey);
      try { editor.edit(work); } finally { editor.nextLabel = null; }
      return true;
    },
    /** The window's buttons for a transcript: Keep in the file / Remove from the file, and Captions for the narration. */
    tools(box, item, lines, redraw) {
      const button = (key, run) => { const element = document.createElement('button'); element.type = 'button'; element.textContent = ui(key); element.addEventListener('click', run); box.appendChild(element); };
      const inFile = this.list().some(entry => entry && entry.id === item.id);
      if (inFile) button('editor.subsUnkeep', () => this.unkeep(item).then(redraw));
      if (inFile && this.changed(item, lines)) button('editor.subsUpdate', () => this.keep(item, lines).then(redraw));   // (edited since it was kept: the file still has the old words)
      if (!inFile) button('editor.subsKeep', () => this.keep(item, lines).then(redraw));
      button('editor.subsNarration', () => this.narration(item, lines));
    },
    /** The lines of a transcript as the file keeps them. */
    linesToKeep(lines) { return mergeTranscriptLines(lines, { minMs: 0, mergeWords: 0, mergeGapMs: -1 }).map(line => ({ start: line.start, end: line.end, name: line.name, step: line.step, text: line.text, tr: line.tr, ...(line.typed ? { typed: line.typed } : {}) })); },
    /** True when the file's copy of this transcript has other words than the one shown. */
    changed(item, lines) {
      const kept = this.list().find(entry => entry && entry.id === item.id);
      return !!kept && JSON.stringify(kept.lines) !== JSON.stringify(this.linesToKeep(lines));
    },
    /** Keep in the file: the transcript (as this browser has it now) into data-transcripts (one undo step). */
    async keep(item, lines) {
      const entry = { id: item.id, at: item.at, lang: item.lang, title: item.title, ms: item.ms, marks: item.marks, lines: this.linesToKeep(lines) };
      const done = await this.change('editor.subsHistoryKeep', () => this.holder().setAttribute('data-transcripts', JSON.stringify(this.list().filter(other => other && other.id !== item.id).concat(entry))));
      if (done) showToast(ui('editor.subsKept'));
    },
    /** Remove from the file (one undo step); this browser's copy stays. */
    async unkeep(item) {
      const done = await this.change('editor.subsHistoryUnkeep', () => {
        const list = this.list().filter(other => other && other.id !== item.id);
        if (list.length) this.holder().setAttribute('data-transcripts', JSON.stringify(list)); else this.holder().removeAttribute('data-transcripts');
      });
      if (done) showToast(ui('editor.subsUnkept'));
    },
    /** Captions for the narration: each narrated slide without captions in a language gets the words said on it in that language (one undo step). */
    async narration(item, lines) {
      const visits = transcriptVisits(item.marks, item.ms), original = editorLanguages.originalCode();
      const codes = [''].concat(editorLanguages.list().map(entry => entry.code));
      const plan = [];
      editor.modelScenes().forEach(scene => codes.forEach(code => {
        const sound = deckLanguages.narrationName('data-narration', code), captions = deckLanguages.narrationName('data-narration-captions', code);
        if (!scene.hasAttribute(sound) || scene.hasAttribute(captions)) return;
        const language = code || original, length = (parseFloat(scene.getAttribute(deckLanguages.narrationName('data-narration-length', code))) || 0) * 1000;
        const said = transcriptForSlide(lines, visits[scene.getAttribute('data-name')], length);
        const textCode = captionBase(language) === item.lang ? '' : captionBase(language);
        const cues = said.map(line => ({ start: line.start / 1000, end: line.end / 1000, text: transcriptTextIn(line, textCode, item.lang) })).filter(cue => cue.text && cue.end > cue.start);
        if (cues.length) plan.push({ scene, captions, hint: 'narration-' + scene.getAttribute('data-name') + (code ? '-' + code : '') + '-captions', cues });
      }));
      if (!plan.length) { showToast(ui('editor.subsNarrationNone')); return; }
      const done = await this.change('editor.subsHistoryNarration', () => {
        const assets = editor.modelAssets();
        plan.forEach(entry => { entry.scene.setAttribute(entry.captions, addAsset(assets, mediaCaptions.dataUrlOf(mediaCaptions.toVtt(entry.cues)), entry.hint)); editor.changedNodes.add(entry.scene); });   // (slides not on the canvas: Undo reads them again)
        writeAssetsOf(editor.model, assets);
      });
      if (done) showToast(ui('editor.subsNarrationDone', { count: new Set(plan.map(entry => entry.scene)).size }));
    },
  };
  transcriptKeeper.editorHooks = editorTranscripts;   // (the shared window shows the editor's buttons through these)
