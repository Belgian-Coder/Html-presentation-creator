//@ Section 17: editorNarration, editorLesson, editorLessonRoutes (narration and branching lessons).
//@ uses: editor, showToast, lessonPaths, state, escapeHtml, editorCanvas, mediaCaptions, releaseMicrophone (from 17-editor-core, 03-helpers, 16-lesson-paths, 02-state, 18-editor-canvas, 07-components-media)
//@ where: editor-only
  /* ---- Narration (round 24B; the player is narratedPlay, section 16) ----
     Slide › Narration…: a window to record your voice for the slide on screen (the microphone is asked for only when you press
     Record), play it, delete it, or use an audio file instead. The sound is kept in the ASSETS block like a sound on a slide; the
     slide names it in data-narration and its length in data-narration-length. While you record, Next click (or the Right arrow key)
     marks the moment a click step appears: data-narration-steps="1.2,4.8". Captions: a WebVTT or SubRip file (Add captions file…),
     kept as data-narration-captions. Each change is ONE undo step. File › Save a narrated copy… writes the self-running copy. */
  const editorNarration = {
    ALLOWED: { 'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/mp4', 'audio/mpeg': 'audio/mpeg', 'audio/mp3': 'audio/mpeg', 'audio/wav': 'audio/wav', 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/x-m4a': 'audio/x-m4a', 'audio/aac': 'audio/aac' },
    state: 'idle',        // 'idle' or 'recording'
    box: null,            // the window's content while it is open
    name: '',             // the data-name of the slide the window is about (its element is found again each time: Undo replaces the model)
    recorder: null,
    stream: null,
    chunks: [],
    steps: [],            // the click moments marked while recording (seconds)
    startedAt: 0,
    stoppedAt: 0,
    timer: 0,
    keyHandler: null,
    watcher: null,        // watches the window being closed
    player: null,         // the preview sound
    note: '',             // the last click marked, shown under the status

    /** "12.4 s". */
    secondsText(seconds) { return ui('editor.narrationSeconds', { seconds: (Math.round(seconds * 10) / 10).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }); },
    /** The times written in data-narration-steps as numbers. */
    markedTimes(scene) { return String(scene.getAttribute('data-narration-steps') || '').split(',').map(text => parseFloat(text)).filter(time => Number.isFinite(time) && time >= 0); },
    /** The number of captions lines of the slide's narration. */
    captionCount(scene) {
      const name = scene.getAttribute('data-narration-captions');
      return name ? mediaCaptions.parse(mediaCaptions.textOfUrl(editor.modelAssets()[name])).length : 0;
    },

    /** The slide of the model the window is about (null when it is gone). */
    sceneNow() { return editor.modelScenes().find(scene => scene.getAttribute('data-name') === this.name) || null; },

    /** Slide › Narration…: the window for the slide on screen. */
    open() {
      editorCanvas.finishTyping();
      if (!editor.selected) return;
      this.name = editor.selected.getAttribute('data-name');
      this.note = '';
      const dialog = editor.openDialog(ui('editor.narrationTitle'), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      const button = (name, key, extra) => '<button type="button" data-narr="' + name + '"' + (extra || '') + '>' + escapeHtml(ui(key)) + '</button>';
      grid.innerHTML = '<div class="narr"><p class="editor-note narr-intro">' + escapeHtml(ui('editor.narrationIntro')) + '</p>' +
        '<p class="narr-status" role="status" aria-live="polite"></p><p class="narr-steps"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('record', 'editor.narrationRecord', ' class="is-primary"') + button('next-click', 'editor.narrationNextClick') + button('play', 'editor.narrationPlay') +
        button('delete', 'editor.narrationDelete') + button('import', 'editor.narrationImport') + button('routes', 'cmd.lessonRoutes') + '</div>' +
        '<h4>' + escapeHtml(ui('editor.narrationCaptions')) + '</h4><p class="narr-captions"></p>' +
        '<div class="editor-buttons narr-buttons">' + button('captions-add', 'editor.narrationCaptionsAdd') + button('captions-remove', 'editor.narrationCaptionsRemove') + '</div>' +
        '<h4>' + escapeHtml(ui('editor.narrationMedia')) + '</h4><p class="narr-media-note"></p>' +
        '<select class="narr-media" data-narr-media aria-label="' + escapeHtml(ui('editor.narrationMedia')) + '"><option value="duck">' + escapeHtml(ui('editor.narrationMediaDuck')) + '</option><option value="pause">' + escapeHtml(ui('editor.narrationMediaPause')) + '</option><option value="both">' + escapeHtml(ui('editor.narrationMediaBoth')) + '</option></select></div>';
      this.box = grid.querySelector('.narr');
      this.box.addEventListener('click', event => { const target = event.target.closest('[data-narr]'); if (target) this.onClick(target.dataset.narr); });
      this.box.addEventListener('change', event => { if (event.target.matches('[data-narr-media]')) this.setMediaPolicy(event.target.value); });
      this.watcher = new MutationObserver(() => { if (dialog.hidden) this.finish(false); });
      this.watcher.observe(dialog, { attributes: true, attributeFilter: ['hidden'] });
      this.draw();
    },
    /** The window's lines and buttons from what the slide has now. */
    draw() {
      const box = this.box, scene = this.sceneNow();
      if (!box || !box.isConnected || !scene) return;
      const has = scene.hasAttribute('data-narration'), recording = this.state === 'recording', total = stepsOf(scene);
      const length = parseFloat(scene.getAttribute('data-narration-length')) || 0;
      const marked = recording ? this.steps : this.markedTimes(scene);
      const set = (selector, text) => { box.querySelector(selector).textContent = text; };
      set('.narr-status', recording ? ui('editor.narrationRecording', { time: this.secondsText((performance.now() - this.startedAt) / 1000) }) : has ? ui('editor.narrationInfo', { length: length ? this.secondsText(length) : '?' }) : ui('editor.narrationNone'));
      set('.narr-steps', this.note || (!total ? ui('editor.narrationNoSteps') : has || recording ? ui('editor.narrationStepsInfo', { done: Math.min(marked.length, total), total, times: marked.length ? marked.map(time => this.secondsText(time)).join(', ') : '–' }) : ''));
      const setButton = (name, text, disabled) => { const item = box.querySelector('[data-narr="' + name + '"]'); if (text) item.textContent = text; item.disabled = !!disabled; };
      setButton('record', ui(recording ? 'editor.narrationStop' : 'editor.narrationRecord'), false);
      setButton('next-click', '', !recording || !total);
      setButton('play', ui(this.player && !this.player.paused ? 'editor.narrationPause' : 'editor.narrationPlay'), recording || !has);
      setButton('delete', '', recording || !has);
      setButton('import', '', recording);
      const cues = this.captionCount(scene);
      set('.narr-captions', cues ? ui('editor.narrationCaptionsCount', { count: cues }) : ui('editor.narrationCaptionsNone'));
      setButton('captions-add', '', recording || !has);
      setButton('captions-remove', '', recording || !scene.hasAttribute('data-narration-captions'));
      const hasClips = !!scene.querySelector(MEDIA_PLAYED), policy = box.querySelector('[data-narr-media]');   // (the slide's own video or sound: how it shares the sound with the voice)
      policy.value = ['pause', 'both'].includes(scene.getAttribute('data-narration-media')) ? scene.getAttribute('data-narration-media') : 'duck';
      policy.disabled = recording || !hasClips;
      set('.narr-media-note', hasClips ? '' : ui('editor.narrationMediaNone'));
    },
    /** The slide's own clips and the voice: "duck" (the default), "pause" or "both" (data-narration-media; one undo step). */
    setMediaPolicy(value) {
      const slide = this.sceneNow();
      if (!slide || !['duck', 'pause', 'both'].includes(value)) return;
      if ((slide.getAttribute('data-narration-media') || 'duck') === value) return;
      this.change('editor.narrationHistoryMedia', (assets, scene) => { if (value === 'duck') scene.removeAttribute('data-narration-media'); else scene.setAttribute('data-narration-media', value); });
    },
    onClick(what) {
      if (what === 'record') { if (this.state === 'recording') this.stop(); else this.record(); }
      else if (what === 'next-click') this.markClick();
      else if (what === 'play') this.togglePlay();
      else if (what === 'delete') this.remove();
      else if (what === 'import') this.importFile();
      else if (what === 'captions-add') this.addCaptions();
      else if (what === 'captions-remove') this.removeCaptions();
      else if (what === 'routes' && this.state !== 'recording') editorLessonRoutes.open();   // (Preview every route, round 33B)
    },
    /** The window closed (replaced: another window took its place): a closed window keeps its recording, a replaced one throws it away; the preview stops. */
    finish(replaced) {
      if (this.watcher) { this.watcher.disconnect(); this.watcher = null; }
      if (this.state === 'recording') { if (replaced) this.discard(); else this.stop(); }
      this.stopPlayer();
      this.box = null;
    },
    /** Called when any window opens (editor.openDialog): if it takes the place of the narration window, the recording is dropped and the microphone freed. */
    replaced() { if (this.box) this.finish(true); },
    /** Throws a recording away: the microphone is freed, the Next click key and the timer go, nothing is saved. */
    discard() {
      clearInterval(this.timer);
      this.timer = 0;
      if (this.keyHandler) { document.removeEventListener('keydown', this.keyHandler, true); this.keyHandler = null; }
      const recorder = this.recorder, stream = this.stream;
      this.recorder = null;
      this.stream = null;
      this.state = 'idle';
      this.chunks = [];
      this.steps = [];
      if (recorder) { recorder.discarded = true; stopRecorder(recorder); }
      releaseMicrophone(stream);
    },

    /* ---- Recording ---- */
    /** Starts recording: the browser asks for the microphone now, not before. */
    async record() {
      if (this.state !== 'idle' || !this.sceneNow()) return;
      if (!canRecordSound()) { showToast(ui('editor.narrationNoRecorder')); return; }
      this.stopPlayer();
      const stream = await askMicrophone();
      if (!stream) { showToast(ui('editor.narrationNoMic')); return; }
      if (!this.box || !this.box.isConnected || this.state !== 'idle') { releaseMicrophone(stream); return; }   // (the window closed while the browser asked)
      const recorder = makeRecorder(stream);
      if (!recorder) { showToast(ui('editor.narrationNoRecorder')); return; }
      this.stream = stream;
      this.recorder = recorder;
      this.chunks = [];
      this.steps = [];
      this.note = '';
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) this.chunks.push(event.data); });
      recorder.addEventListener('stop', () => this.recorded(recorder));
      recorder.start(500);
      this.startedAt = performance.now();
      this.state = 'recording';
      this.keyHandler = event => {
        if (!this.box || !this.box.isConnected) { this.discard(); return; }   // (the window is gone: the keys are the deck's again)
        if ((event.key === 'ArrowRight' || event.key === 'PageDown') && !event.repeat) { event.preventDefault(); event.stopPropagation(); this.markClick(); } else if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); event.stopPropagation(); }
      };
      document.addEventListener('keydown', this.keyHandler, true);
      this.timer = setInterval(() => { if (!this.box || !this.box.isConnected) this.discard(); else this.draw(); }, 200);
      this.draw();
      const next = this.box.querySelector('[data-narr="next-click"]');
      (next.disabled ? this.box.querySelector('[data-narr="record"]') : next).focus();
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
    stop() {
      if (this.state !== 'recording' || !this.recorder) return;
      this.stoppedAt = performance.now();
      this.state = 'idle';
      clearInterval(this.timer);
      document.removeEventListener('keydown', this.keyHandler, true);
      this.keyHandler = null;
      stopRecorder(this.recorder);
      this.draw();
    },
    /** The recorder finished: the sound goes into the slide as one undo step. */
    async recorded(recorder) {
      releaseMicrophone(this.stream);   // (the microphone is free again)
      this.stream = null;
      this.recorder = null;
      if (recorder.discarded) return;   // (thrown away: the window was replaced or closed without keeping it)
      const timed = Math.max(0.1, Math.round((this.stoppedAt - this.startedAt) / 100) / 10);
      const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
      const marked = this.steps.slice();
      this.chunks = [];
      if (!blob.size) { showToast(ui('editor.narrationNoSound')); this.draw(); return; }
      const dataUrl = this.normalized(await this.readAsDataUrl(blob));
      if (!dataUrl) { showToast(ui('editor.narrationNoRecorder')); this.draw(); return; }
      const length = (await this.measure(dataUrl)) || timed;   // (the length of the sound itself; the clock only when the browser cannot tell)
      const latest = Math.max(0, Math.round((length - 0.5) * 10) / 10);   // (a step marked at the very end still shows before the sound ends)
      this.keep(dataUrl, length, marked.map(time => Math.min(time, latest)), 'editor.narrationHistory');
    },
    readAsDataUrl(blob) {
      return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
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
    /** Runs `work(assets)` on the model as ONE undo step named by `labelKey`; files no slide names any more are dropped from the block. */
    change(labelKey, work) {
      editor.whenModelFree().then(free => {
        const scene = this.sceneNow();
        if (!scene) return;
        if (!free) { showToast(ui('editor.narrationBusy')); return; }
        const before = [scene.getAttribute('data-narration'), scene.getAttribute('data-narration-captions')];
        editor.nextLabel = ui(labelKey);
        try {
          editor.edit(() => {
            const assets = editor.modelAssets();
            work(assets, scene);
            before.forEach(name => { if (name && hasOwn(assets, name) && !this.stillUsed(name)) delete assets[name]; });
            writeAssetsOf(editor.model, assets);
          }, { node: scene });
        } finally { editor.nextLabel = null; }
        this.draw();
      });
    },
    /** The slide gets this sound (steps: the marked click times; none: they are cleared) and loses the old sound and captions. */
    keep(dataUrl, length, steps, labelKey) {
      this.stopPlayer();
      this.change(labelKey, (assets, scene) => {
        const hint = 'narration-' + scene.getAttribute('data-name');
        scene.removeAttribute('data-narration-captions');   // (the words belonged to the old sound)
        scene.setAttribute('data-narration', addAsset(assets, dataUrl, hint));
        scene.setAttribute('data-narration-length', String(length));
        if (steps.length) scene.setAttribute('data-narration-steps', steps.join(',')); else scene.removeAttribute('data-narration-steps');
      });
      this.note = '';
      showToast(ui('editor.narrationSaved', { length: this.secondsText(length) }));
    },
    /** Delete narration: the sound, its times and its captions leave the slide (one undo step). */
    remove() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute('data-narration')) return;
      this.stopPlayer();
      this.change('editor.narrationHistoryDelete', (assets, scene) => ['data-narration', 'data-narration-length', 'data-narration-steps', 'data-narration-captions', 'data-narration-media'].forEach(name => scene.removeAttribute(name)));
      this.note = '';
      showToast(ui('editor.narrationDeleted'));
    },
    /** Use an audio file instead of recording. */
    importFile() {
      if (!this.sceneNow() || this.state !== 'idle') return;
      editorCanvas.pickFile('audio/*', file => {
        if (!this.ALLOWED[String(file.type).toLowerCase()]) { showToast(ui('editor.narrationWrongFile')); return; }
        editorCanvas.readFile(file, async raw => {
          const dataUrl = this.normalized(raw);
          if (!dataUrl) { showToast(ui('editor.narrationWrongFile')); return; }
          const length = await this.measure(dataUrl);
          this.keep(dataUrl, length, [], 'editor.narrationHistoryImport');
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
      if (!slide || !slide.hasAttribute('data-narration')) return;
      editorCanvas.pickFile('.vtt,.srt,text/vtt,text/plain', file => {
        if (file.size > mediaCaptions.MAX_BYTES) { showToast(ui('editor.narrationCaptionsBad')); return; }
        file.text().then(text => {
          const cues = mediaCaptions.parse(text);
          if (!cues.length) { showToast(ui('editor.narrationCaptionsBad')); return; }
          this.change('editor.narrationHistoryCaptions', (assets, scene) => {
            scene.setAttribute('data-narration-captions', addAsset(assets, mediaCaptions.dataUrlOf(mediaCaptions.toVtt(cues)), 'narration-' + scene.getAttribute('data-name') + '-captions'));
          });
        }).catch(() => showToast(ui('editor.narrationCaptionsBad')));
      });
    },
    removeCaptions() {
      const slide = this.sceneNow();
      if (!slide || !slide.hasAttribute('data-narration-captions')) return;
      this.change('editor.narrationHistoryCaptions', (assets, scene) => scene.removeAttribute('data-narration-captions'));
    },

    /* ---- Preview ---- */
    togglePlay() {
      if (this.player && !this.player.paused) { this.player.pause(); this.draw(); return; }
      const scene = this.sceneNow(), name = scene && scene.getAttribute('data-narration');
      const url = name ? editor.modelAssets()[name] : '';
      if (!url) return;
      if (!this.player) {
        this.player = new Audio();
        this.player.addEventListener('ended', () => this.draw());
        this.player.addEventListener('pause', () => this.draw());
        this.player.src = url;
      }
      const started = this.player.play();
      if (started && started.catch) started.catch(() => {});
      this.draw();
    },
    stopPlayer() {
      if (!this.player) return;
      this.player.pause();
      this.player.removeAttribute('src');
      this.player = null;
    },

    /** A narrated copy (no notes): a slide that has a narration but no captions keeps its speaker notes as data-transcript, one line each
        ("@2 " in front: the line belongs to click step 2), so the Transcript panel has words for it (round 28B). */
    bakeTranscripts(copy) {
      copy.querySelectorAll('section.scene[data-narration]:not([data-narration-captions])').forEach(scene => {
        const lines = Array.from(scene.querySelectorAll('aside.speaker-notes p, aside.speaker-notes li')).map(item => {
          const text = item.textContent.replace(/\s+/g, ' ').trim(), step = parseInt(item.getAttribute('data-note-step'), 10) || 0;
          return text && step ? '@' + step + ' ' + text : text;
        }).filter(Boolean);
        if (lines.length) scene.setAttribute('data-transcript', lines.join('\n'));
      });
    },
    /* ---- The narrated copy and Play narrated from the editor ---- */
    /** True when some slide has a narration (the model: also what is not saved yet). */
    hasAny() { return editor.modelScenes().some(scene => scene.hasAttribute('data-narration')); },
    /** File › Save a narrated copy…: a view-only copy (no editor, presenter view or notes) that plays by itself after a Start click. */
    async exportCopy() {
      editorCanvas.finishTyping();
      if (!this.hasAny()) { showToast(ui('editor.narrationNoneAnywhere')); return; }
      const name = currentFileName().replace(/\.html?$/i, '') + '-narrated.html';
      // speaker notes are private: a slide without captions gets its notes as the transcript only when the author says yes
      const noteSlides = editor.modelScenes().filter(scene => scene.hasAttribute('data-narration') && !scene.hasAttribute('data-narration-captions') && scene.querySelector('aside.speaker-notes p, aside.speaker-notes li')).length;
      let notesTranscript = false;
      if (noteSlides) { const askedAt = Date.now(); notesTranscript = window.confirm(ui('editor.narrationNotesAsk', { count: noteSlides })) && Date.now() - askedAt >= 50; }   // (a blocked dialog answers at once: then no)
      await editor.writeNewFile(name, editor.serialize({ narrated: true, notesTranscript }));
    },
    /** File › Play narrated: the work as it is now in a new tab, from the slide on screen; the tab asks for a Start click first. */
    playInTab() {
      editorCanvas.finishTyping();
      if (!this.hasAny()) { showToast(ui('editor.narrationNoneAnywhere')); return; }
      const url = URL.createObjectURL(new Blob([editor.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + '#' + (editor.selected ? editor.selected.getAttribute('data-name') : '') + '?narrated=1', '_blank');
      showToast(ui(opened ? 'editor.playOpened' : 'toast.popupBlockedTab'));
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };

  /* ---- Branching lessons in the editor (round 33B) ----
     An answer of a quiz has "After this answer, show" in the Element tab (data-branch on the answer: a slide of extra help); the slide that ends
     the extra help has "When this extra-help slide is done" in the Slide tab (data-rejoin). Preview every route (editorLessonRoutes) lists
     every path through the lesson, by answer, with the slides and the time, and plays one in a new tab. Each choice is one undo step. */
  const editorLesson = {
    /** The options of "After this answer, show": every other slide (backup and skipped ones say so), the answer's own choice selected. */
    branchOptionsHtml(answer) {
      const current = answer.getAttribute('data-branch') || '', home = answer.closest('section.scene');
      const option = (value, label) => '<option value="' + escapeHtml(value) + '"' + (value === current ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
      const slides = editor.modelScenes().filter(scene => scene !== home);
      const lines = slides.map(scene => {
        const title = lessonPaths.titleOf(scene);
        return option(lessonPaths.nameOf(scene), scene.hasAttribute('data-backup') ? ui('editor.lessonBranchBackup', { title }) : scene.hasAttribute('data-skip') ? ui('editor.lessonBranchSkipped', { title }) : ui('editor.lessonBranchNormal', { title }));
      });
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

  /* ---- Preview every route (round 33B): the window of every path through a branching lesson ---- */
  const editorLessonRoutes = {
    routes: [],   // the routes of the open window

    /** Slide › Preview every route…: the window with every route, by answer, with its slides and its time. */
    open() {
      editorCanvas.finishTyping();
      const slides = editor.modelScenes();
      if (!slides.length) { showToast(ui('editor.routesNoSlides')); return; }
      const { list, mainCount } = lessonPaths.ordered(slides);
      const { routes, dropped } = lessonPaths.routes(list, mainCount);
      const titles = new Map(list.map(scene => [lessonPaths.nameOf(scene), lessonPaths.titleOf(scene)]));
      const extra = new Set(Array.from(lessonPaths.infoOf(list).remedial, at => lessonPaths.nameOf(list[at])));
      this.routes = routes;
      const dialog = editor.openDialog(ui('editor.routesTitle'), { done: true });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '';
      const box = document.createElement('div');
      box.className = 'lesson-routes';
      grid.appendChild(box);
      const add = (parent, tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; parent.appendChild(node); return node; };
      add(box, 'p', 'editor-note', ui('editor.routesIntro'));
      lessonPaths.problemsOf(list).forEach(problem => add(box, 'p', 'editor-note is-tip', ui(problem.kind === 'normal' ? 'editor.routesIgnoredBranch' : 'editor.routesIgnoredRejoin', { quiz: titles.get(lessonPaths.nameOf(list[problem.quiz])), name: titles.get(problem.name) || problem.name })));   // (answers the lesson ignores: flagged)
      if (routes.length === 1 && !routes[0].picks.length) add(box, 'p', 'editor-note is-tip', ui('editor.routesNoBranch'));
      const short = text => (text.length > 40 ? text.slice(0, 39) + '…' : text);
      const list2 = add(box, 'ol');
      routes.forEach((route, at) => {
        const button = add(add(list2, 'li'), 'button', 'lesson-route');
        button.type = 'button';
        button.dataset.route = String(at);
        button.title = ui('editor.routesPlay');
        const head = add(button, 'span', 'lesson-route-head');
        add(head, 'b', '', ui('editor.routesRoute', { number: at + 1 }));
        add(head, 'small', '', formatMinutesSeconds(route.seconds) + ' · ' + ui('editor.routesSlides', { count: route.names.length }));
        if (route.picks.length) {
          const answers = route.picks.map(pick => {
            const quiz = narratedLesson.quizOf(list[pick.quiz]);
            return ui('editor.routesAnswers', { quiz: titles.get(lessonPaths.nameOf(list[pick.quiz])), answers: pick.cards.map(index => short(narratedLesson.answerText(quiz.cards[index]))).join(' / ') });
          });
          add(button, 'span', 'lesson-route-answers', answers.join(' · '));
        }
        const chain = add(button, 'span', 'lesson-route-slides');
        route.names.forEach((name, index) => {
          if (index) chain.appendChild(document.createTextNode(' → '));
          const label = titles.get(name) || name;
          if (extra.has(name)) add(chain, 'b', '', label); else chain.appendChild(document.createTextNode(label));
        });
      });
      if (dropped) add(box, 'p', 'editor-note', ui('editor.routesMore', { count: dropped }));
      add(box, 'p', 'editor-note', ui('editor.routesTimeNote'));
      box.addEventListener('click', event => {
        const target = event.target.closest('[data-route]');
        if (target) this.play(this.routes[Number(target.dataset.route)]);
      });
    },
    /** Plays one route: the work as it is now in a new tab, whose slides follow the route (the tab asks for a Start click first). */
    play(route) {
      if (!route) return;
      editorCanvas.finishTyping();
      const url = URL.createObjectURL(new Blob([editor.serialize({ previewCopy: true })], { type: 'text/html' }));
      const opened = window.open(url + '#' + encodeURIComponent(route.names[0]) + '?narrated=1&lessonroute=' + route.names.map(encodeURIComponent).join(','), '_blank');
      showToast(ui(opened ? 'editor.routesOpened' : 'toast.popupBlockedTab'));
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };

