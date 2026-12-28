//@ Section 17: editorNarration, second half: recording, keeping and removing a narration, captions, the preview player, transcripts; then editorLesson (branching lessons).
//@ inside: const editorNarration = { ... } (from 17-editor-narration; the object ends here)
//@ uses: countDown, outputScope, editor, showToast, lessonPaths, state, dataBlocks, escapeHtml, editorCanvas, mediaCaptions, microphone, listenToLevel, titleOf, narratedPlay, deckLanguages, editorLanguages, canRecordSound, makeRecorder, stopRecorder, ui, blobToDataUrl, editorTalkView (from 17-editor-narration, 17-editor-core-editor, 03c-interface, 16-lesson-paths, 02-state, 03-helpers, 18-editor-canvas, 07-components-media, 16-microphone, 04b-languages, 17-editor-languages, 04-texts, 03-helpers-data, 16-narrated-play, 17-editor-routes-view, 01b-data-blocks)
//@ where: editor-only
    /* ---- Recording ---- */
    /** Starts recording: the browser asks for the microphone now, not before; then the 3-2-1 count-in (it can be switched off). */
    async record() {
      if (this.state !== 'idle' || !this.sceneNow()) return;
      if (!canRecordSound()) { showToast(ui('editor.narrationNoRecorder')); return; }
      this.stopPlayer();
      const stream = await microphone.openLive();   /* (the chosen microphone: 16-microphone) */
      if (!stream) { showToast(ui('editor.narrationNoMic')); return; }
      if (!this.box || !this.box.isConnected || this.state !== 'idle') { microphone.close(stream); return; }   // (the window closed while the browser asked)
      const recorder = makeRecorder(stream);
      if (!recorder) { microphone.close(stream); showToast(ui('editor.narrationNoRecorder')); return; }
      this.stream = stream;
      this.recorder = recorder;
      this.steps = [];
      this.history = [];
      this.peak = 0;
      this.note = '';
      this.stopMeter = listenToLevel(stream, level => this.onLevel(level));   // (the meter moves during the count-in too: the voice can be checked first)
      this.state = 'counting';
      this.keyHandler = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.discard(); this.draw(); } };   // (Esc in the count-in: as while recording, the take stops and the window stays)
      document.addEventListener('keydown', this.keyHandler, true);
      if (this.countIn && !await countDown(left => { this.count = left; this.draw(); }, () => this.recorder === recorder)) return;   // (cancelled, or the window closed: discard has freed the microphone)
      this.count = 0;
      this.startRecording(recorder);
    },
    /** The count-in is over: the recorder starts, the Next click key works. */
    startRecording(recorder) {
      const chunks = [], take = recorder.take = Object.assign(this.target(), { chunks, steps: this.steps, startedAt: 0, stoppedAt: 0 });   // (its own sound, times and slide: the window may be on another slide or a new take before it is saved)
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) chunks.push(event.data); });
      recorder.addEventListener('stop', () => this.recorded(recorder, take));
      recorder.addEventListener('error', () => {   // (the take ends here and what was recorded is kept)
        take.failed = true;
        if (this.recorder === recorder && this.state === 'recording') this.stop();
        setTimeout(() => this.recorded(recorder, take), 2000);   // (the stop event follows; else this keeps the take)
      });
      try { recorder.start(500); } catch (error) { this.discard(); this.draw(); showToast(ui('editor.narrationNoRecorder')); return; }   // (the microphone went during the count-in)
      this.startedAt = take.startedAt = performance.now();
      this.state = 'recording';
      if (this.keyHandler) document.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = event => {
        if (!this.box || !this.box.isConnected) { this.discard(); return; }   // (the window is gone: the keys are the deck's again)
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.discard(); this.draw(); this.box.querySelector('.narr-rec').focus(); showToast(ui('editor.narrationDiscarded')); return; }   // (Esc throws the take away; the window and the earlier narration stay)
        if ((event.key === 'ArrowRight' || event.key === 'PageDown') && !event.repeat) { event.preventDefault(); event.stopPropagation(); this.markClick(); } else if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); event.stopPropagation(); }
      };
      document.addEventListener('keydown', this.keyHandler, true);
      this.timer = setInterval(() => { if (!this.box || !this.box.isConnected) this.discard(); else this.draw(); }, 200);
      this.draw();
      const next = this.box.querySelector('[data-narr="next-click"]');
      (next.hidden ? this.box.querySelector('[data-narr="record"]') : next).focus();
    },
    /** A frame of the level meter: the bar, the clock and the live waveform. */
    onLevel(level) {
      if (!this.box || !this.box.isConnected) return;
      this.box.querySelector('.narr-studio').style.setProperty('--level', level.toFixed(2));
      if (this.state !== 'recording') return;
      const seconds = (performance.now() - this.startedAt) / 1000;
      this.box.querySelector('.narr-time').textContent = this.clock(seconds);
      this.peak = Math.max(this.peak, level);
      if (this.history.length < seconds * 10) { this.history.push(this.peak); this.peak = 0; }
      this.paintWave();
    },
    /** Next click: the time of the next click step is marked. */
    markClick() {
      const scene = this.sceneNow(), total = scene ? stepsOf(scene) : 0;
      if (this.state !== 'recording' || !total) return;
      if (this.steps.length >= total) { showToast(ui('editor.narrationAllMarked', { total })); return; }
      const time = Math.round((performance.now() - this.startedAt) / 100) / 10;
      this.steps.push(time);
      this.note = ui('editor.narrationClickMarked', { number: this.steps.length, total, time: this.secondsText(time) });
      this.draw();
    },
    /** Stops recording: the take is kept (recorded). */
    stop() {
      if (this.state !== 'recording' || !this.recorder) return;
      this.recorder.take.stoppedAt = performance.now();
      this.recorder.take.pending = true;   // (until the take is on the slide: beforeSave)
      this.taking = (this.taking || 0) + 1;
      this.state = 'idle';
      clearInterval(this.timer);
      this.stopLevel();
      document.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = null;
      stopRecorder(this.recorder);
      this.draw();
    },
    /** The recorder finished: the sound goes into the slide as one undo step. */
    async recorded(recorder, take) {
      if (take.ended) return;
      try { await this.keepTake(recorder, take); } finally { if (take.pending) { take.pending = false; this.taking--; } }
    },
    /** False while a recording runs or its take is not on the slide yet (saving then reloads the page and loses it); else typed words are kept. */
    beforeSave() {
      if (this.state !== 'idle' || this.taking) {
        if (typeof editorShare !== 'undefined') editorShare.pending = null;   // (Share and export made nothing)
        showToast(ui('editor.saveAfterTake'));
        return false;
      }
      this.keepTypedWords();
      return true;
    },
    /** recorded(), the work. */
    async keepTake(recorder, take) {
      if (take.ended) return;   // (once: the stop event, or the wait after an error)
      take.ended = true;
      if (this.recorder === recorder && this.state === 'recording') this.stop();   // (the microphone was unplugged: the take ends here and is kept)
      microphone.close(recorder.stream);   // (the microphone is free again)
      if (this.recorder === recorder) { this.stream = null; this.recorder = null; }
      if (recorder.discarded) return;   // (thrown away: the window was replaced or closed without keeping it)
      const timed = Math.max(0.1, Math.round((take.stoppedAt - take.startedAt) / 100) / 10);
      const blob = new Blob(take.chunks, { type: recorder.mimeType || 'audio/webm' });
      if (!blob.size) { showToast(ui('editor.narrationNoSound')); this.draw(); return; }
      const dataUrl = this.normalized(await blobToDataUrl(blob));
      if (!dataUrl) { showToast(ui('editor.narrationNoRecorder')); this.draw(); return; }
      const length = (await this.measure(dataUrl)) || timed;   // (the length of the sound itself; the clock only when the browser cannot tell)
      const latest = Math.max(0, Math.round((length - 0.5) * 10) / 10);   // (a step marked at the very end still shows before the sound ends)
      await this.keep(dataUrl, length, take.steps.map(time => Math.min(time, latest)), 'editor.narrationHistory', take);
    },
    /** A data: URL as the file keeps sounds ("data:audio/webm;base64,…": no codecs part, the common types only); '' when it is not a sound we keep. */
    normalized(dataUrl) {
      const found = /^data:([^;,]+)(?:;[^,]*?)?;base64,(.*)$/s.exec(String(dataUrl));
      const type = found && this.ALLOWED[found[1].toLowerCase()];
      return type ? 'data:' + type + ';base64,' + found[2] : '';
    },

    /* ---- Keeping, deleting, importing ---- */
    /** Whether any slide, layout or reusable block still names the file (so it must stay in the ASSETS block). */
    stillUsed(name) {
      return assetRefsOf(editor.model).some(ref => ref.name === name);
    },
    /** The slide and the language the window works on now. */
    target() { return { name: this.name, lang: this.lang }; },
    /** Runs `work(assets)` on the model as ONE undo step named by `labelKey`, on the slide and language of `target` (asked for now: a sound may be read for a moment while the window goes on); files no slide names any more are dropped from the block. `done` runs only when the step was made. */
    change(labelKey, work, target = this.target(), done = null, needs = null) {
      return editor.whenModelFree().then(free => {
        const shown = this.target();
        this.name = target.name; this.lang = target.lang;
        let made = false;
        try { made = this.changeNow(labelKey, work, free, needs); } finally { this.name = shown.name; this.lang = shown.lang; }
        if (made && done) done();
        this.draw();
      });
    },
    /** The change itself, on the slide and language set by change(). */
    changeNow(labelKey, work, free, needs) {
      const scene = this.sceneNow();
      if (!scene || (needs && !needs(scene))) return;
      if (!free) { showToast(ui('editor.narrationBusy')); return; }
      const before = [scene.getAttribute(this.at('data-narration')), scene.getAttribute(this.at('data-narration-captions'))];
      editor.nextLabel = ui(labelKey);
      editor.nextWhere = ui('editor.historySlide', { number: editor.modelScenes().indexOf(scene) + 1 });   // (the window's slide, not the one on the canvas)
      try {
        editor.edit(() => {
          const assets = editor.modelAssets();
          work(assets, scene);
          before.forEach(name => { if (name && hasOwn(assets, name) && !this.stillUsed(name) && dataBlocks.readable('deckBlocks', editor.model)) delete assets[name]; });   // (an unread block may use the old file)
          writeAssetsOf(editor.model, assets);
        }, { node: scene });
      } finally { editor.nextLabel = null; editor.nextWhere = undefined; }
      return true;
    },
    /** A message about the change just made; its Undo takes back that step only (undo draws the window again). */
    said(message) { if (editor.undoToast) editor.undoToast(message); },
    /** Undo or Redo with the window open: the sound and its waveform are read again. */
    afterRestore() { this.stopPlayer(); this.peaks = {}; const scene = this.sceneNow(); if (scene && this.keptWords(scene) !== this.ttsKept) this.ttsFor = ''; this.draw(); },   // (words typed and not kept yet stay, unless this step changed the kept ones)
    /** The slide gets this sound (steps: the marked click times; none: they are cleared) and loses the old sound and captions. */
    keep(dataUrl, length, steps, labelKey, target) {
      const shown = target.name === this.name && target.lang === this.lang;   // (else the window went on: what it plays and says there stays)
      if (shown) this.stopPlayer();
      this.peaks = {};   // (a new take may reuse a freed file name)
      const kept = this.change(labelKey, (assets, scene) => {
        const hint = 'narration-' + scene.getAttribute('data-name') + (this.lang ? '-' + this.lang : '');
        scene.removeAttribute(this.at('data-narration-captions'));   // (the words belonged to the old sound)
        scene.setAttribute(this.at('data-narration'), addAsset(assets, dataUrl, hint));
        scene.setAttribute(this.at('data-narration-length'), String(length));
        if (steps.length) scene.setAttribute(this.at('data-narration-steps'), steps.join(',')); else scene.removeAttribute(this.at('data-narration-steps'));
      }, target, () => this.said(ui(target.failed ? 'editor.narrationStoppedEarly' : 'editor.narrationSaved', { length: this.secondsText(length) })));
      if (shown) this.note = '';
      return kept;
    },
    /** Delete narration: the sound, its times and its captions leave the slide (one undo step). */
    remove() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute(this.at('data-narration'))) return;
      this.stopPlayer();
      this.change('editor.narrationHistoryDelete', (assets, scene) => {
        ['data-narration', 'data-narration-length', 'data-narration-steps', 'data-narration-captions'].forEach(name => scene.removeAttribute(this.at(name)));
        const left = ['', ...editorLanguages.list().map(entry => entry.code)].some(code => ['data-narration', 'data-narration-tts'].some(name => scene.hasAttribute(deckLanguages.narrationName(name, code))));
        if (!left) scene.removeAttribute('data-narration-media');   // (how the slide's clips share the sound is for every language)
      }, this.target(), () => this.said(ui('editor.narrationDeleted')));
      this.note = '';
    },
    /** Use an audio file instead of recording. */
    importFile() {
      if (!this.sceneNow() || this.state !== 'idle') return;
      const target = this.target();
      editorCanvas.pickFile('audio/*', file => {
        // (a browser may give no type, or one of its own: then the name tells)
        const type = this.ALLOWED[String(file.type).toLowerCase()] ? String(file.type) : mediaInventory.typeOfFile({ type: '', name: file.name });
        if (!this.ALLOWED[type.toLowerCase()]) { showToast(ui('editor.narrationWrongFile')); return; }
        editorCanvas.readFile(file, async raw => {
          const dataUrl = this.normalized(String(raw).replace(/^data:[^;,]*/, 'data:' + type));
          if (!dataUrl) { showToast(ui('editor.narrationWrongFile')); return; }
          this.taking = (this.taking || 0) + 1;
          try {
            const length = await this.measure(dataUrl);
            await this.keep(dataUrl, length, [], 'editor.narrationHistoryImport', target);
          } finally { this.taking--; }
        }, { kind: 'none' });
      });
    },
    /** The length of a sound in seconds, to a tenth (0: not known). */
    measure(dataUrl) {
      return new Promise(resolve => {
        const audio = new Audio();
        let done = false;
        const finish = value => { if (done) return; done = true; audio.removeAttribute('src'); resolve(Number.isFinite(value) && value > 0 ? Math.round(value * 10) / 10 : 0); };
        audio.preload = 'metadata';
        audio.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(audio.duration)) finish(audio.duration);
          else { audio.addEventListener('timeupdate', () => finish(audio.duration), { once: true }); audio.currentTime = 1e7; }   // (a recording without a length in its header: moving to the end tells it)
        });
        audio.addEventListener('error', () => finish(0));
        setTimeout(() => finish(0), 5000);
        audio.src = dataUrl;
      });
    },

    /* ---- Captions ---- */
    addCaptions() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute(this.at('data-narration'))) return;
      const target = this.target(), sound = slide.getAttribute(this.at('data-narration'));
      editorCanvas.pickFile('.vtt,.srt,text/vtt,text/plain', file => {
        if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.narrationCaptionsBad')); return; }
        file.text().then(text => {
          const cues = mediaCaptions.parse(text);
          if (!cues.length) { showToast(ui('editor.narrationCaptionsBad')); return; }
          this.change('editor.narrationHistoryCaptions', (assets, scene) => {
            scene.setAttribute(this.at('data-narration-captions'), addAsset(assets, mediaCaptions.dataUrlOf(mediaCaptions.toVtt(cues)), 'narration-' + scene.getAttribute('data-name') + (this.lang ? '-' + this.lang : '') + '-captions'));
          }, target, null, scene => scene.getAttribute(this.at('data-narration')) === sound);   // (the recording they were picked for: deleted or recorded again meanwhile, they are dropped)
        }).catch(() => showToast(ui('editor.narrationCaptionsBad')));
      });
    },
    /** Removes the captions file of this slide's narration (one undo step). */
    removeCaptions() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute(this.at('data-narration-captions'))) return;
      this.change('editor.narrationHistoryCaptions', (assets, scene) => scene.removeAttribute(this.at('data-narration-captions')));
    },

    /* ---- Preview ---- */
    /** The preview sound, made when first needed (null: the slide has none). */
    readyPlayer() {
      const scene = this.sceneNow(), name = scene && scene.getAttribute(this.at('data-narration')), url = name ? editor.modelAssets()[name] : '';
      if (!url) return null;
      if (!this.player) {
        const player = this.player = new Audio();
        player.addEventListener('ended', () => { if (this.player !== player) return; player.currentTime = 0; this.draw(); });   // (stopPlayer may have let it go)
        this.player.addEventListener('pause', () => this.draw());
        this.player.src = url;
      }
      return this.player;
    },
    /** Plays or pauses the preview of this slide's narration. */
    togglePlay() {
      if (this.player && !this.player.paused) { this.player.pause(); return; }
      if (!this.readyPlayer()) return;
      const started = this.player.play();
      if (started && started.catch) started.catch(() => {});
      this.draw();
      const follow = () => { if (this.player && !this.player.paused && this.box && this.box.isConnected) { this.paintWave(); requestAnimationFrame(follow); } };   // (the playhead moves smoothly)
      requestAnimationFrame(follow);
    },
    /** Stops the preview and lets its sound go. */
    stopPlayer() {
      if (!this.player) return;
      this.player.pause();
      this.player.removeAttribute('src');
      this.player = null;
    },

    /** The transcripts a narrated copy writes on `scene`: [{ code, items }] ('' = the original notes), one for each language whose narration is a recording without captions, from that language's notes (else the original's). */
    transcriptPlan(scene) {
      const aside = scene.querySelector('aside.speaker-notes'), codes = new Set();
      ['', ...editorLanguages.list().map(entry => entry.code)].forEach(code => {
        const source = deckLanguages.narrationSource(scene, code);
        if (source === null || !scene.hasAttribute(deckLanguages.narrationName('data-narration', source)) || scene.hasAttribute(deckLanguages.narrationName('data-narration-captions', source))) return;
        codes.add(code && aside && deckLanguages.translationOf(aside, code) !== null ? code : '');
      });
      return Array.from(codes, code => ({ code, items: this.transcriptNotes(scene, code).filter(item => item.text.trim()) })).filter(entry => entry.items.length);
    },
    /** A narrated copy (no notes): such a slide keeps its speaker notes as data-transcript, one line each ("@2 " in front: the line
        belongs to click step 2), so the Transcript panel has words for it; translated notes as data-transcript-<code>. */
    bakeTranscripts(copy) {
      copy.querySelectorAll('section.scene').forEach(scene => {
        this.transcriptPlan(scene).forEach(({ code, items }) => {
          const lines = items.map(item => (item.step ? '@' + item.step + ' ' : '') + item.text.replace(/\s+/g, ' ').trim());
          scene.setAttribute(code ? 'data-transcript-' + code : 'data-transcript', lines.join('\n'));
        });
      });
    },
    /** The notes of `scene` (language `code`) that may go in a narrated copy as its transcript: presenter-only key hints ("Press → to start, or P…") left out. */
    transcriptNotes(scene, code) { return this.notesOf(scene, code).filter(item => !isPresenterHint(item.text)); },
    /* ---- The narrated copy and Play narrated from the editor ---- */
    /** True when some slide has a narration (the model: also what is not saved yet), played in language `code` ('' = the original). */
    hasAny(code = '') { return narratedPlay.hasAny(editor.modelScenes(), code); },
    /** True when a narrated copy made now would play something: the slides it will hold, in the language it opens in. */
    copyHasNarration() {
      const scope = outputScope.serializeScope(outputScope.current(), true), kept = scope ? new Set(scope.names) : null;
      return narratedPlay.hasAny(editor.modelScenes().filter(scene => !kept || kept.has(scene.getAttribute('data-name'))), editorLanguages.code());
    },
    /** File › Share and export… › Narrated copy: a view-only copy (no editor, presenter view or notes) that plays by itself after a Start click. */
    async exportCopy(made) {
      editorCanvas.finishTyping();
      if (!this.beforeSave()) return;
      if (!this.copyHasNarration()) { menuMode.reveal('narration'); showToast(ui(this.hasAny(editorLanguages.code()) ? 'editor.narrationNoneInCopy' : 'editor.narrationNoneAnywhere')); return; }
      const picked = outputScope.current(), scope = outputScope.serializeScope(picked, true);   // (round 304: the outputs' slides, with the extra help their quizzes send to)
      const kept = scope ? new Set(scope.names) : null, extras = scope ? scope.names.length - picked.names.length : 0;
      const name = exportStem(picked.route) + '-narrated.html';
      // speaker notes are private: a slide without captions gets its notes as the transcript only when the author says yes
      const noteSlides = editor.modelScenes().filter(scene => !kept || kept.has(scene.getAttribute('data-name'))).filter(scene => this.transcriptPlan(scene).length);
      let notesTranscript = false;
      if (noteSlides.length) {
        notesTranscript = await this.askNotes(noteSlides);
        if (notesTranscript === null) return;   // (the window was closed: no copy)
      }
      if (extras) showToast(ui(extras === 1 ? 'output.lessonExtraOne' : 'output.lessonExtra', { count: extras }));   // (said before the save window: the copy holds more than the version)
      await editor.writeNewFile(name, editor.serialize({ narrated: true, notesTranscript, scope }), true, made);
    },
    /** The question in a window with two named buttons, over a preview of the notes of the slides `list` that would go in: true (notes in the copy), false (notes out) or null (window closed). */
    askNotes(list) {
      return new Promise(resolve => {
        const dialog = editor.openDialog(ui('editor.narrationNotesTitle'), { icon: 'mic' });
        const grid = dialog.querySelector('.editor-template-grid'), scenes = editor.modelScenes();
        const preview = list.map(scene => '<li><b>' + escapeHtml(ui('editor.narrationNotesSlide', { number: scenes.indexOf(scene) + 1, title: titleOf(scene) })) + '</b>' +
          this.transcriptPlan(scene).map(({ code, items }) => (editorLanguages.list().length ? '<i>' + escapeHtml(editorLanguages.nameOf(code)) + '</i>' : '') +
            items.map(item => '<span>' + escapeHtml(item.text.replace(/\s+/g, ' ').trim()) + '</span>').join('')).join('') + '</li>').join('');
        grid.innerHTML = '<div class="narr-ask"><p>' + escapeHtml(ui(list.length === 1 ? 'editor.narrationNotesAskOne' : 'editor.narrationNotesAsk', { count: list.length })) + '</p>' +
          '<ul class="narr-notes-preview" aria-label="' + escapeHtml(ui('editor.narrationNotesPreview')) + '">' + preview + '</ul><div class="editor-buttons"><button type="button" class="is-primary" data-answer="no">' + escapeHtml(ui('editor.narrationNotesNo')) + '</button><button type="button" data-answer="yes">' + escapeHtml(ui('editor.narrationNotesYes')) + '</button></div></div>';
        const answer = value => { watcher.disconnect(); if (!dialog.hidden) editor.closeDialog(); resolve(value); };
        const watcher = new MutationObserver(() => { if (dialog.hidden) answer(null); });
        watcher.observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
        grid.querySelector('.narr-ask').addEventListener('click', event => { const button = event.target.closest('[data-answer]'); if (button) answer(button.dataset.answer === 'yes'); });
      });
    },
    /** File › Play narrated: the work as it is now in a new tab, from the slide on screen; the tab asks for a Start click first. */
    playInTab() {
      editorCanvas.finishTyping();
      if (!this.hasAny(editorLanguages.code())) { menuMode.reveal('narration'); showToast(ui('editor.narrationNoneAnywhere')); return; }   // (the copy plays the language shown here: editor.serialize bakes it)
      const version = editorTalkView.routeQuery();   // (round 304: the talk version you work in goes along, "#slide?route=id&narrated=1")
      const opened = editor.openPreviewTab('#' + (editor.selected ? editor.selected.getAttribute('data-name') : '') + '?' + (version ? version + '&' : '') + 'narrated=1');
      showToast(ui(opened ? 'editor.playOpened' : 'toast.popupBlockedTab'));
    },
  };

  /* ---- Branching lessons in the editor ----
     An answer of a quiz has "After this answer, show" in the Element tab (data-branch on the answer: a slide of extra help); the slide that ends
     the extra help has "When this extra-help slide is done" in the Slide tab (data-rejoin). Each choice is one undo step. */
  const editorLesson = {
    /** The options of "After this answer, show": every other slide (backup and skipped ones say so), the answer's own choice selected. */
    branchOptionsHtml(answer) {
      const current = answer.getAttribute('data-branch') || '', home = answer.closest('section.scene');
      const option = (value, label) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const slides = editor.modelScenes().filter(scene => scene !== home);
      const isHelp = scene => scene.hasAttribute('data-backup') || scene.hasAttribute('data-skip');   // (extra help: listed first; normal slides go in a group)
      const lineOf = scene => {
        const title = lessonPaths.titleOf(scene);
        return option(lessonPaths.nameOf(scene), scene.hasAttribute('data-backup') ? ui('editor.lessonBranchBackup', { title }) : scene.hasAttribute('data-skip') ? ui('editor.lessonBranchSkipped', { title }) : title);
      };
      const normal = slides.filter(scene => !isHelp(scene));
      const lines = slides.filter(isHelp).map(lineOf);
      if (normal.length) lines.push('<optgroup label="' + escapeHtml(ui('editor.lessonBranchNormalGroup')) + '">' + normal.map(lineOf).join('') + '</optgroup>');
      if (current && !slides.some(scene => lessonPaths.nameOf(scene) === current)) lines.push(option(current, current));   // (a slide that is gone stays visible, to be changed)
      return option('', ui('editor.lessonBranchNone')) + lines.join('');
    },
    /** The Slide tab's "When this extra-help slide is done": only on a backup or skipped slide, on one with the mark, or on one an answer sends to. */
    slideFieldHtml(scene) {
      const name = lessonPaths.nameOf(scene), slides = editor.modelScenes();
      const sent = slides.some(other => Array.from(other.querySelectorAll('.quiz-answers > [data-branch]')).some(card => card.getAttribute('data-branch') === name));
      if (!(sent || scene.hasAttribute('data-rejoin') || scene.hasAttribute('data-backup') || scene.hasAttribute('data-skip'))) return '';
      const current = scene.hasAttribute('data-rejoin') ? scene.getAttribute('data-rejoin') : '-';   // ('-': no mark; '': back after the quiz; else a slide's name)
      const option = (value, label) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const choices = option('-', ui('editor.lessonRejoinNone')) + option('', ui('editor.lessonRejoinAfter')) +
        slides.filter(other => other !== scene).map(other => option(lessonPaths.nameOf(other), ui('editor.lessonRejoinAt', { title: lessonPaths.titleOf(other) }))).join('');
      return editor.field('editor.lessonRejoin', '<select data-slide-field="rejoin">' + choices + '</select>', ui('editor.lessonRejoinNote'));
    },
    /** Writes the Slide tab's choice: '-' removes the mark, '' goes back after the quiz, a name goes on at that slide. */
    assignRejoin(scene, value) {
      editor.nextLabel = ui('editor.lessonRejoinHistory');
      try { editor.edit(() => { if (value === '-') scene.removeAttribute('data-rejoin'); else scene.setAttribute('data-rejoin', value); }, { node: scene }); } finally { editor.nextLabel = null; }
    },
  };
