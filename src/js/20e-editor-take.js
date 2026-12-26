//@ Section 20e: takeRecorder, Record a take (its window and its pure helpers: 20e-editor-take-window): you present the talk yourself in a new tab (keys, clicker, voice, a round camera bubble) and it becomes a video; Retake from a slide records on from there and the runs are joined. The count-in and Pause: 20e-editor-take-pause.
//@ uses: addEditorStyles, takeRetakenElsewhere, takeForget, takeLockName, takeHold, takeWatch, takeBarElement, takeDeckOf, wakeSound, takeLetGo, takeJoinPlan, takeRetakeCut, takeIsWhole, outputScope, cameraBubble, CAMERA_CORNERS, cameraNext, editor, editorCanvas, VIDEO_SIZES, VIDEO_AUDIO_BITS, videoMimeChoice, videoBitrate, videoCanRecord, videoFormatFields, VIDEO_FORMAT_FIELDS, videoAddressOptions, SHORTS, shortsComposer, shortsOptions, shortsBar, shortsCamera, recordingCard, videoShareThisTab, videoIsTab, videoRecorder, microphone, canRecordSound, audioContextClass, openIdb, idbRun, askToConfirm, goToSlide, restartCurrentSlide, firstSlideOfTalk, currentScene, slideHeadingOf, state, stage, deck, scenes, DECK_ID, KEYS, downloadFile, exportFileName, formatMinutesSeconds, uiIcon, markInterface, showToast, runSafely, shownTitle, escapeHtml, ui, ink, pointerTools, picturePopout, talkEnd, goToBox, settingsPanel, viewerKeys (from 13-settings-panel, 21b-viewer-keys, 20e-editor-take-shorts, 20e-editor-take-window, 20e-editor-output-scope, 07-fx-live-camera, 17-editor-core-editor, 18-editor-canvas, 20e-editor-video-export, 16-microphone, 03-helpers, 03c-interface, 08-navigation, 08-navigation-2, 10-talk-routes, 02-state, 09-controls-input, 13-files-import, 03b-icons, 04-texts, 03-helpers-data, 09-controls-ink, 09-controls-pointer, 08-picture-popout, 08-talk-end, 21c-goto)
//@ where: editor-only
  /* ---- Record a take ----
     The editor's window (takeExport.open) picks size, type and corner, then opens a preview copy at
     #?take=1080&format=auto&camera=bottom-right. That tab (takeRecorder) shares itself (cut to the stage with Element Capture first, so the status
     bar stays out), asks for the microphone (and camera) and records while you present; the bubble is part of the stage. Each run is a segment with
     cues [slide name, click, ms], written to IndexedDB at once, so a closed tab loses nothing. Retake cuts at a slide and records on.
     A count of 3, 2, 1 in the bar comes before every start (countIn); the recorder starts after it.
     Pause stops the recorder and the clock of the cues (current.pausedAt); Resume goes on at the same slide and click.
     Save video plays the segments one after the other into one new recording (one whole run is its own file), downloads it and empties the store;
     Discard empties it. Nothing is uploaded. */

  const TAKE_STORES = { segments: { keyPath: 'id' }, chunks: { keyPath: ['id', 'seq'] } };

  /* ---- The recording tab: a preview copy opened at #?take=… ---- */
  const takeRecorder = {
    TICK_MS: 100,
    SETTLE_MS: 250,    // what the page showed until now is out of the shared picture after this long
    options: null,     // { height, format, camera (a corner, '' for none), deck (the id the take is kept under) }
    phase: 'idle',     // idle, asking, counting, recording, stopping, list, joining, saving (also while discarding)
    leftInStore: [],   // ids of old parts still in the store, because a retake could not be written there: they go with the take
    segments: [],      // the take: [{ id, at, ms, cut, cues, mime, partial }] in order
    storeIsOld: false,   // true once a retake was not written there: the store holds the take as it was before it, so later retakes stay out of it too
    blobs: new Map(),  // segment id -> its video (this tab's copy of what the store holds)
    asked: null,       // the start that still waits for the microphone, the camera or the lock: { cut }; another start, or a share that ended, replaces it
    current: null,     // the segment being recorded: { segment, recorder, chunks, seq, writes, started (moves on by every pause), pausedAt (while paused), resuming, held (takeHoldTalk) }
    display: null,     // the share of this tab (kept between the runs of one take: a retake asks nothing again)
    mic: null,         // the microphone (microphone.openLive)
    camera: null,      // the camera stream of the bubble
    mixer: null,       // { context, destination }: the tab's sound and the voice in one track
    corner: '',
    mode: '',          // element, region or tab: what the recording shows (videoRecorder.narrow)
    card: null,
    bar: null,
    bubble: null,
    count: 0,          // the number of the count-in in the bar
    timer: 0,
    joining: null,     // { cancelled, done, total } while the take is joined
    dbPromise: null,
    title: '',

    /** At start-up of a tab opened by Record a take: the kept take (from an earlier visit) or the Start card. */
    async setUp(options) {
      this.options = options;
      this.chosen = { shape: options.shape, height: options.height, crops: options.crops };   // (what the address asked for: a new take)
      this.corner = options.camera;
      this.title = document.title;
      deck.classList.add('is-take');
      addEditorStyles();   // (held back at start)
      takeWatch.watch();
      if (!this.wrappedGoTo && typeof goToBox !== 'undefined') {
        this.wrappedGoTo = true;
        const available = goToBox.available.bind(goToBox);
        goToBox.available = () => available() && !deck.classList.contains('is-take');
      }
      window.addEventListener('keydown', event => this.onKey(event), true);
      window.addEventListener('pagehide', () => this.release());
      this.segments = await this.stored();
      if (this.segments.length) this.keptOptions(this.segments[0]);
      if (this.segments.length) this.showList(); else this.showStart();
    },

    /** A kept take records on as it began: its shape and size, with fresh word positions wherever the editor measured them. */
    keptOptions(first) {
      this.options.shape = first.shape || '';
      if (first.height) this.options.height = first.height;
      if (first.crops) this.options.crops = new Map([...first.crops, ...(this.chosen.crops || [])]);
    },

    /* ---- Cards ---- */
    /** The tab's card: a title, words, an optional part (a list, the microphone picker) and buttons [[ui key, run, secondary, icon]]. */
    showCard(title, words, part, buttons) {
      this.closeCard();
      this.card = recordingCard('take-card', title, title, words, part, buttons);
    },
    /** Removes the card. */
    closeCard() { if (this.card) { this.card.remove(); this.card = null; } },
    /** The Start card (`problem`: a ui key that says why the last try did not start). */
    showStart(problem, detail) {
      Object.assign(this.options, this.chosen);
      const picker = document.createElement('div');
      picker.className = 'take-mic';
      if (canRecordSound()) picker.appendChild(microphone.picker(true));
      this.showCard(problem ? ui('take.problemTitle') : editorTitle(), problem ? ui(problem, { error: detail || '' }) : ui('take.cardNote'), picker,
        [['take.start', () => this.begin(firstSlideOfTalk()), false, 'video'], ['take.closeTab', () => window.close(), true]]);
    },
    /** The take so far: every slide visit with its time and Retake from here, then Save video, Discard and Close. */
    showList() {
      this.phase = 'list';
      if (this.display && this.display.getVideoTracks().some(track => track.readyState === 'ended')) this.release();   // (Stop sharing ended the take: the microphone and the camera go off too)
      const plan = takeJoinPlan(this.segments);
      const list = document.createElement('ol');
      list.className = 'take-slides';
      plan.slides.forEach(visit => {
        const scene = scenes.find(item => item.dataset.name === visit.name), line = document.createElement('li');
        line.innerHTML = '<span class="take-slide-name"></span><span class="take-slide-time"></span><button type="button" class="is-secondary"></button>';
        line.querySelector('.take-slide-name').textContent = scene ? slideHeadingOf(scene) : visit.name;
        line.querySelector('.take-slide-time').textContent = formatMinutesSeconds(visit.length / 1000);
        const retake = line.querySelector('button');
        retake.textContent = ui('take.retake');
        retake.disabled = !scene;
        retake.addEventListener('click', () => runSafely('take', () => this.retake(visit)));
        list.appendChild(line);
      });
      this.showCard(ui('take.listTitle', { length: formatMinutesSeconds(plan.total / 1000) }), ui(this.stores && !this.storeIsOld ? 'take.listNote' : 'take.listNoteMemory'), list,
        [['take.save', () => this.save(), false, 'download'], ['take.discard', () => this.discard(), true], ['take.closeTab', () => window.close(), true]]);
    },

    /* ---- Recording ---- */
    /** The recording did not start: the Start card says why; after a retake (`cut`) the take is still whole, so its list comes back with the reason. */
    notStarted(problem, detail, cut) {
      this.phase = 'idle';
      this.asked = null;   // (a prompt still open: its answer starts nothing)
      this.release();   // (nothing records: the share, microphone and camera go off)
      if (!cut) { this.showStart(problem, detail); return; }
      this.showList();
      showToast(ui(problem, { error: detail || '' }));
    },
    /** Start (or a retake, `cut`: what it keeps and drops once there is a recording) at slide `index`: the share of this tab (asked from the click, once a take), the microphone, the camera, then the recorder. */
    begin(index, cut) {
      if (this.phase !== 'idle' && this.phase !== 'list') return;
      if (!videoCanRecord()) { this.notStarted('take.unsupported', '', cut); return; }
      const [width, height] = VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];
      this.closeCard();
      this.phase = 'asking';
      const live = this.display && this.display.getVideoTracks().some(track => track.readyState === 'live');
      (live ? Promise.resolve(this.display) : videoShareThisTab(width, height)).then(display => this.record(display, index, height, cut), error => this.notStarted(error && (error.name === 'NotAllowedError' || error.name === 'AbortError') ? 'take.denied' : 'take.failed', error && error.message, cut));
    },
    /** The share was given: cut it to the stage, add the voice and the camera, and start a new segment at slide `index`. */
    async record(display, index, height, cut) {
      const track = display.getVideoTracks()[0];
      if (!videoIsTab(track)) { display.getTracks().forEach(item => item.stop()); this.notStarted('take.wrongSurface', '', cut); return; }
      const asked = this.asked = { cut };
      const gone = () => {   // (after every wait: true when the share was let go meanwhile, so this start is over)
        if (this.asked === asked && this.display !== display) this.notStarted('take.denied', '', cut);
        return this.asked !== asked || this.display !== display;
      };
      if (this.display !== display) {
        if (this.mixer) { this.mixer.context.close().catch(() => {}); this.mixer = null; }   // (the old mix hears the old share)
        if (this.display && this.display.getTracks) this.display.getTracks().forEach(item => item.stop());
        this.display = display;
        track.addEventListener('ended', () => this.shareEnded());
        const mode = await videoRecorder.narrow(track, this.options?.shape !== 'shorts');
        if (gone()) return;
        this.mode = mode;
        if (this.mode === 'other') { this.display = null; display.getTracks().forEach(item => item.stop()); return this.notStarted('take.wrongSurface', '', cut); }
      }
      if (!this.mic && canRecordSound()) {
        const mic = await microphone.openLive();
        if (gone()) { microphone.close(mic); return; }
        this.mic = mic;
        if (!this.mic) showToast(ui('take.noMic'));
      }
      if (this.corner) {
        const shown = await this.cameraOn();
        if (gone()) return;   // (the corner stays for the next start)
        if (!shown) this.corner = '';
      }
      const shorts = this.options?.shape === 'shorts';
      const sound = this.mixed();
      const choice = videoMimeChoice(type => MediaRecorder.isTypeSupported(type), this.options.format, !!sound);
      if (!choice) { this.notStarted('take.unsupported', '', cut); return; }
      const letGo = await takeHold(takeLockName(this.owner()), cut ? 'exclusive' : 'shared');   // (a retake records alone; nobody deletes while a tab records)
      if (gone()) { if (letGo) letGo(); return; }
      if (!letGo) { this.notStarted('take.recordingElsewhere', '', cut); return; }
      const changed = cut && await takeRetakenElsewhere(this);
      if (gone()) { letGo(); return; }
      if (changed) { letGo(); this.release(); this.showList(); return; }
      if (track.readyState === 'ended') { letGo(); this.notStarted('take.denied', '', cut); return; }   // (Stop sharing while the microphone or the camera was asked for)
      let recorder;
      try {
        if (shorts) this.composer = shortsComposer.start(display, this.camera, this.options.crops, this.mode);
        recorder = new MediaRecorder(new MediaStream([shorts ? this.composer.track : track].concat(sound ? [sound] : [])), { mimeType: choice.type, videoBitsPerSecond: videoBitrate(height), audioBitsPerSecond: VIDEO_AUDIO_BITS });
      } catch (error) { this.composer = this.composer?.stop(); letGo(); this.notStarted('take.failed', error && error.message, cut); return; }
      const segment = { id: 'take-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ms: 0, cut: null, cues: [], mime: choice.type, partial: true };
      if (this.options?.height) segment.height = this.options.height;
      if (shorts) { segment.shape = 'shorts'; segment.crops = this.options.crops; }
      const session = this.segments.length ? this.segments[0].session : segment.id;   // (a retake stays in its take; another tab records another)
      if (session) segment.session = session;
      if (cut) segment.retakes = { keep: cut.keep.map(kept => [kept.id, kept.cut]), drop: cut.drop };   // (the old end goes once the new one is there)
      const current = this.current = { segment, recorder, cut, chunks: [], seq: 0, writes: Promise.resolve(), letGo, started: performance.now() };
      if (cut && this.storeIsOld) current.unkept = current.forgotten = true;   // (the store keeps the older, whole take)
      recorder.addEventListener('start', () => { current.started = performance.now(); segment.at = Date.now(); segment.cues = segment.cues.slice(-1).map(([name, step]) => [name, step, 0]); });   // (the video's first moment: a transcript is timed from it, its first slide is the one then shown)
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) { current.begun = true; this.saveChunk(current, event.data, event.timeStamp); } else if (!this.beforeFlush(current, event.timeStamp)) { current.flushedAt = null; if (current.onFlush) current.onFlush(); } });   // ("start" comes before any video: the first piece says it records, I25)
      recorder.addEventListener('stop', () => runSafely('take', () => this.finish(current)));
      recorder.addEventListener('error', () => { if (this.current === current) { current.failed = true; if (cut) this.dropMark(segment.id); this.stop(true); } });
      takeWatch.watch();
      if (state.currentIndex === index) restartCurrentSlide(); else { goToSlide(index); if (state.step) goToStep(0); }
      deck.classList.add('is-take-recording');
      if (!await this.countIn(current)) return;   // (cancelled: cancelCount has let everything go)
      if (track.readyState === 'ended') { this.cancelCount(); return; }   // (its event is still to come)
      if (cut) segment.retakes.marked = this.markRetake(segment.id);
      current.started = performance.now();
      segment.at = Date.now();
      try { recorder.start(1000); } catch (error) { if (cut) this.dropMark(segment.id); this.removeBar(); deck.classList.remove('is-take-recording'); this.current = null; this.composer = this.composer?.stop(); letGo(); this.notStarted('take.failed', error && error.message, cut); return; }   // (the share ended just now)
      this.phase = 'recording';
      const heard = liveCaptions.on, token = liveCaptions.startToken;
      transcriptKeeper.talkStarted();
      if (!heard && (liveCaptions.on || liveCaptions.startToken !== token)) this.startedCaptions = true;   // (Keep a transcript: captions listen, or will once their language is checked)
      this.mark();
      this.renderBar();
      this.timer = setInterval(() => runSafely('take', () => this.tick()), this.TICK_MS);
    },
    /** The browser's Stop sharing: a recording stops and is kept, a count is cancelled, a start that still asks for the microphone or the camera ends at once, and beside the list or a save the microphone and the camera go off. (While stopping, showList sees it.) */
    shareEnded() {
      if (this.phase === 'recording') this.stop();
      else if (this.phase === 'counting') this.cancelCount();
      else if (this.phase === 'asking') this.notStarted('take.denied', '', this.asked?.cut);
      else if (this.phase !== 'stopping') this.release();
    },
    /** The tab's sound and the voice as one track (a Web Audio mix); null when there is neither. */
    mixed() {
      const inputs = [this.display, this.mic].filter(stream => stream && stream.getAudioTracks().length), Context = audioContextClass();
      if (!inputs.length) return null;
      if (inputs.length === 1 || !Context) return inputs[0].getAudioTracks()[0];
      if (!this.mixer) {
        const context = new Context(), destination = context.createMediaStreamDestination();
        inputs.forEach(stream => context.createMediaStreamSource(stream).connect(destination));
        this.mixer = { context, destination };
      }
      wakeSound(this.mixer.context);
      return this.mixer.destination.stream.getAudioTracks()[0];
    },
    /** Every tenth of a second: a cue when the slide or click changed, and the time in the bar and the title. */
    tick() {
      if (this.phase !== 'recording') return;
      this.mark();
      const ms = takeJoinPlan(this.current.cut ? this.current.cut.keep : this.segments).total + this.passed(this.current), paused = this.current.pausedAt != null && !this.current.pausing;
      const time = this.current.begun ? formatMinutesSeconds(ms / 1000) : ui('take.starting');
      document.title = ui(paused ? 'take.titlePaused' : 'take.titleRecording', { time });
      if (this.bar) this.bar.querySelector('.take-time').textContent = time;
      shortsBar(this.options, this.bar, ms);
      if (this.bar && paused) this.bar.querySelector('.take-label').textContent = ui('take.paused');
      if (this.bar && this.current.begun) this.bar.querySelector('.take-pause').disabled = !!(this.current.pausing || this.current.resuming);
    },

    /** A cue [slide name, click, ms into the segment] when the slide or the click changed. */
    mark() {
      if (this.current.pausedAt != null) return;   // (nothing records)
      const scene = currentScene(), cues = this.current.segment.cues, last = cues[cues.length - 1];
      if (!scene || (last && last[0] === scene.dataset.name && last[1] === state.step)) return;
      cues.push([scene.dataset.name, state.step, Math.round(this.passed(this.current))]);
      this.journal(this.current);
    },
    /** Stop (the button, Esc, the share ended, or `failed`: the recorder gave an error): the recorder stops; the segment is kept, also when no stop event comes. */
    stop(failed) {
      if (this.phase !== 'recording') return;
      this.phase = 'stopping';
      clearInterval(this.timer);
      this.mark();
      const current = this.current, end = () => runSafely('take', () => this.finish(current));
      current.segment.ms = Math.round(this.passed(current));
      setTimeout(() => { if (this.current === current) end(); }, failed ? 2500 : 15000);   // (finish runs once)
      try { if (current.recorder.state !== 'inactive') current.recorder.stop(); } catch (error) { end(); }
    },
    /** The recorder stopped (Stop or error): the segment joins the take and the list shows. A retake replaces the old end only if it holds sound. */
    async finish(current) {
      if (current.finished) return;
      current.finished = true;
      this.phase = 'stopping';
      try {
        clearInterval(this.timer);
        this.composer = this.composer?.stop();
        current.held = current.held?.free();   // (stopped while paused)
        deck.classList.remove('is-take-recording');
        this.removeBar();
        document.title = this.title;
        this.stopCaptions();
        if (current.pausedAt != null) this.freeSpeech();   // (captions that were on before the take listen again)
        const segment = current.segment, blob = new Blob(current.chunks, { type: segment.mime.split(';')[0] });
        segment.partial = false;
        segment.ms = segment.ms || Math.round(this.passed(current));
        if (blob.size && segment.ms > 0 && !(current.cut && current.failed)) {   // (failed: old end)
          this.blobs.set(segment.id, blob);
          await current.writes;
          const noted = current.unkept || this.storeIsOld ? null : current.cut
            ? await this.replaceEnd(current.cut, segment)
            : await this.ask('readwrite', store => store.put(segment));
          const waits = current.cut && this.stores && !noted && !current.unkept && !!current.kept && !!current.noted && !current.noteFailed && !!segment.retakes?.marked;   // (its video and its last note are stored whole, and its mark says so: the next open puts it in the take)
          if (current.cut && !waits) this.dropMark(segment.id);
          if (current.cut) {
            this.segments = current.cut.keep;
            delete segment.retakes;
            if (this.stores && !noted) {   // (the store keeps the old take, this tab the new end)
              this.leftInStore.push(...current.cut.drop);
              this.storeIsOld = true;
              if (!waits && !current.forgotten) await this.forget([segment.id]);
              this.blobs.set(segment.id, blob);
              showToast(ui('take.notKept'));
            } else current.cut.drop.forEach(id => this.blobs.delete(id));
          } else if (this.stores && !noted) {   // (storage full at a first recording: the pieces that fit stay)
            this.storeIsOld = true;
            const partMs = Math.min(segment.ms, current.keptMs || 0);
            const part = Object.assign({}, segment, { partial: true, ms: partMs, cues: segment.cues.filter((cue, at) => !at || (Number(cue[2]) || 0) < partMs) });
            if (!current.kept || (!(await this.ask('readwrite', store => store.put(part))) && !current.noted)) {   // (nothing the list could show stays in the store: this tab keeps its copy)
              await this.forget([segment.id]);
              this.blobs.set(segment.id, blob);
            }
            showToast(ui('take.notKept'));
          }
          this.segments.push(segment);
        } else {
          if (current.cut) this.dropMark(segment.id);   // (first: also when the store refuses to delete it, it never replaces the old end)
          await current.writes;
          if (await this.forget([segment.id]) === false) this.leftInStore.push(segment.id);
          if (current.cut) showToast(ui('take.retakeEmpty'));
        }
      } finally {
        this.current = null;
        if (current.letGo) current.letGo();
      }
      if (this.segments.length) { this.showList(); return; }
      this.release();   // (the shared tab, the microphone and the camera go off)
      this.phase = 'idle';   // (nothing recorded)
      this.showStart('take.empty');
    },

    /* ---- Retake, save, discard ---- */
    /** Retake from a slide: the recording goes on from that slide, and once it is there the take is cut where that slide began. */
    retake(visit) {
      if (this.phase !== 'list') return;
      const later = visit.later;
      const record = () => this.begin(Math.max(0, scenes.findIndex(scene => scene.dataset.name === visit.name)), takeRetakeCut(this.segments, visit));
      if (!later) { record(); return; }
      const scene = scenes.find(item => item.dataset.name === visit.name);   // (a press on the card is a fresh click: the browser may still be asked to share)
      this.showCard(ui('take.retakeTitle'), ui('take.retakeAsk', { name: scene ? slideHeadingOf(scene) : visit.name, count: later }), null,
        [['take.retake', record, false, 'video'], ['take.retakeKeep', () => this.showList(), true]]);
    },
    /** Save video: the take as one file (joined in real time when it has several parts), downloaded (the store stays until New take or Close tab). */
    async save() {
      if (this.phase !== 'list' || !this.segments.length) return;
      const mime = this.segments[0].mime;
      this.phase = 'saving';   // (a second press, Discard or Retake does nothing while the take is read and saved)
      try {
        if (this.stores && await takeRetakenElsewhere(this, true)) return;   // (another tab changed the take: this list is the old one)
        const blob = takeIsWhole(this.segments) ? await this.blobOf(this.segments[0]) : await this.join(takeJoinPlan(this.segments), mime);
        if (blob && !blob.size) showToast(ui('take.joinFailed', { error: ui('take.partUnread') }));
        if (!blob || !blob.size) { this.showList(); return; }   // (Esc while joining, or a part that cannot be read: the take stays)
        this.phase = 'saving';   // (again: join() ends on the list's phase)
        await this.saved(blob, mime);
      } finally {
        if (this.phase === 'saving') this.showList();   // (something failed: the list works again)
      }
    },
    /** The take's file is made: downloaded, then the saved card. */
    async saved(blob, mime) {
      const name = exportFileName('take', /mp4/.test(blob.type || mime) ? 'mp4' : 'webm', exportStem()), length = formatMinutesSeconds(takeJoinPlan(this.segments).total / 1000);
      downloadFile(name, blob, blob.type);
      transcriptKeeper.offerForTake(this.segments.slice(), name.replace(/\.[^.]+$/, ''));   // (a transcript kept while it recorded: its subtitles, timed to the video)
      this.release();
      this.phase = 'idle';
      this.showCard(ui('take.savedTitle'), ui('take.saved', { name, mb: (blob.size / 1e6).toFixed(1), length }) + (this.options?.shape === 'shorts' && takeJoinPlan(this.segments).total > SHORTS.maxMs ? ' ' + ui('take.shortsOver') : ''), null,
        [['take.again', () => downloadFile(name, blob, blob.type), false, 'download'], ['take.newTake', () => takeLetGo(this, () => this.showStart()), true], ['take.closeTab', () => takeLetGo(this, () => window.close()), true]]);
    },
    /** Discard the take (after a question): the store is emptied, the Start card comes back. */
    async discard() {
      if (this.phase !== 'list' || !askToConfirm(ui('take.discardAsk'))) return;
      this.phase = 'saving';   // (no Save video or Retake while the take goes)
      if (!await takeForget(this)) { this.phase = 'list'; return; }
      this.release();   // (the shared tab, the microphone and the camera go off)
      this.phase = 'idle';
      this.showStart();
    },
    /** The pieces of the take joined into one new recording; null when Esc cancelled it or the browser could not do it (a message says so): the take stays. */
    async join(plan, mime) {
      const tidy = [];   // (what to stop and close, however it ends)
      this.phase = 'joining';
      try {
        return await this.joinPieces(plan, mime, tidy);
      } catch (error) {
        showToast(ui('take.joinFailed', { error: String((error && error.message) || error) }));
        return null;
      } finally {
        tidy.reverse().forEach(run => runSafely('take tidy', run));   // (the recorder before its tracks)
        document.title = this.title;
        this.joining = null;
        this.phase = 'list';
      }
    },
    /** Plays the pieces one after the other into one recording (a canvas and a Web Audio track). */
    async joinPieces(plan, mime, tidy) {
      const [width, height] = this.options?.shape === 'shorts' ? SHORTS.size : VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];

      const canvas = document.createElement('canvas'), paint = canvas.getContext('2d'), video = document.createElement('video');
      canvas.width = width;
      canvas.height = height;
      video.playsInline = true;
      const tracks = canvas.captureStream(30).getVideoTracks(), Context = audioContextClass(), context = Context ? new Context() : null;
      if (context) {
        wakeSound(context);
        const out = context.createMediaStreamDestination();
        context.createMediaElementSource(video).connect(out);   // (to the recording only: nothing is heard)
        tracks.push(out.stream.getAudioTracks()[0]);
      }
      tidy.push(() => { video.pause(); tracks.forEach(track => track.stop()); if (context) context.close().catch(() => {}); });
      const kind = /mp4/.test(mime) ? 'mp4' : 'webm', choice = videoMimeChoice(type => MediaRecorder.isTypeSupported(type), kind, tracks.length > 1), picked = choice ? choice.type : mime;   // (round 319: a first part without sound names no sound codec, the joined track has one)
      const recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: picked, videoBitsPerSecond: videoBitrate(Math.min(height, 1080)), audioBitsPerSecond: VIDEO_AUDIO_BITS });
      tidy.push(() => { if (recorder.state !== 'inactive') recorder.stop(); });
      const chunks = [], job = this.joining = { cancelled: false, done: 0, total: plan.total };
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) chunks.push(event.data); });
      let started = false, broken = null;   // (the recorder gave up: what it made so far is no whole video)
      recorder.addEventListener('error', event => { broken = event.error || unread(); });
      let frame = 0;
      const draw = () => { if (video.readyState >= 2) paint.drawImage(video, 0, 0, width, height); frame = requestAnimationFrame(draw); };
      draw();
      tidy.push(() => cancelAnimationFrame(frame));
      tidy.push(holdJoinWhileHidden(job, video, recorder));
      this.showCard(ui('take.joiningTitle'), ui('take.joining'), null, [['take.cancelJoin', () => { job.cancelled = true; }, true]]);
      const words = this.card.querySelector('p');
      const unread = () => new Error(ui('take.partUnread'));
      for (const piece of plan.pieces) {
        if (job.cancelled) break;
        const url = URL.createObjectURL(await this.blobOf(this.segments.find(segment => segment.id === piece.id)));
        tidy.push(() => URL.revokeObjectURL(url));   // (again after the piece: harmless)
        video.src = url;
        await new Promise(resolve => { video.onloadeddata = resolve; video.onerror = resolve; });
        if (video.error || broken || (started && recorder.state === 'inactive')) throw broken || unread();   // (never a video with a hole: the parts are deleted after the save)
        if (!started) recorder.start(1000); else recorder.resume();
        started = true;
        job.playing = true;
        await video.play();
        job.hold();
        await new Promise(resolve => {
          const check = () => {
            const at = video.currentTime * 1000, passed = piece.start + Math.min(at, piece.to);
            words.textContent = ui('take.joiningProgress', { percent: Math.round(passed / Math.max(1, plan.total) * 100), left: formatMinutesSeconds((plan.total - passed) / 1000) });
            document.title = ui('take.titleJoining', { percent: Math.round(passed / Math.max(1, plan.total) * 100) });
            if (job.cancelled || broken || video.ended || video.error || at >= piece.to - 30) resolve(); else setTimeout(check, 20);
          };
          check();
        });
        job.playing = false;
        if (video.error) throw unread();
        if (!job.cancelled && (broken || recorder.state === 'inactive')) throw broken || unread();
        video.pause();
        if (recorder.state === 'recording') recorder.pause();
        URL.revokeObjectURL(url);
      }
      const stopped = new Promise(resolve => recorder.addEventListener('stop', resolve, { once: true }));
      if (recorder.state !== 'inactive') { recorder.stop(); await stopped; }
      if (broken && !job.cancelled) throw broken;
      return job.cancelled ? null : new Blob(chunks, { type: picked.split(';')[0] });
    },
    /** Captions this take switched on go off with it. */
    stopCaptions() {
      if (!this.startedCaptions) return;
      this.startedCaptions = false;
      liveCaptions.stop();   // (also a start that still waits)
    },
    /** Ends the share, the microphone and the camera (the take stays in the store). */
    release() {
      this.cancelCount();
      this.stopCaptions();
      if (this.current && this.current.recorder.state !== 'inactive') this.stop();
      if (this.display) this.display.getTracks().forEach(track => track.stop());
      if (this.mic) microphone.close(this.mic);
      if (this.mixer) this.mixer.context.close().catch(() => {});
      this.display = this.mic = this.mixer = null;
      this.composer = this.composer?.stop();
      this.cameraOff();
      deck.classList.remove('is-video-element');
    },

    /* ---- The camera bubble and the status bar ---- */
    /** Turns the camera on and shows the bubble in its corner (on the stage, so it is in the video); false when there is no picture. */
    async cameraOn() {
      if (!this.camera) {
        const ask = this.asking = this.asking || (this.options?.shape === 'shorts' ? shortsCamera() : cameraBubble.open());   // (one camera, also when the button is pressed twice)
        let camera;
        try { camera = await ask; } catch (error) { if (this.asking === ask) { this.asking = null; showToast(ui('take.noCamera')); } return false; }
        if (this.camera !== camera) {
          if (this.asking !== ask) { cameraBubble.stop(camera); return false; }   // (turned off or let go meanwhile)
          this.asking = null;
          this.camera = camera;
        }
      }
      if (this.options?.shape === 'shorts') return true;   // (drawn into the picture)
      if (!this.bubble) this.bubble = cameraBubble.make(this.camera);
      else cameraBubble.show(this.bubble, this.camera);
      this.bubble.dataset.corner = this.corner || CAMERA_CORNERS[0];
      return true;
    },
    /** Turns the camera off and removes the bubble. */
    cameraOff() {
      this.asking = null;
      cameraBubble.stop(this.camera);
      if (this.bubble) this.bubble.remove();
      this.camera = this.bubble = null;
    },
    /** The bar's Camera button: the bubble on (in the last corner) or off. */
    async toggleCamera() {
      if (this.camera) { this.cameraOff(); this.corner = ''; } else { this.corner = this.corner || this.options.camera || CAMERA_CORNERS[0]; if (!await this.cameraOn()) this.corner = ''; }
      this.renderBar();
    },
    /** The bar's Move camera button: the bubble goes to the next corner, clockwise. */
    moveCamera() {
      if (!this.bubble) return;
      this.corner = cameraNext(CAMERA_CORNERS, this.bubble.dataset.corner);
      this.bubble.dataset.corner = this.corner;
    },
    /** The status bar over the page (outside the stage, so not in the video when the slide is cut out): the red dot, the time, Camera, Move camera, Pause, Stop. */
    showBar() {
      const bar = this.bar = takeBarElement(this);
      deck.appendChild(bar);
      this.renderBar();
    },
    /** Takes the status bar off the page. */
    removeBar() { if (this.bar) { this.bar.remove(); this.bar = null; } },
    /** The Camera button says whether the bubble is on; Move camera only shows with it. Pause becomes Resume while paused. During the count: the number, and Cancel in the place of Stop. */
    renderBar() {
      if (!this.bar) return;
      const paused = this.current?.pausedAt != null && !this.current.resuming && !this.current.pausing, pause = this.bar.querySelector('.take-pause');
      this.bar.classList.toggle('is-paused', paused);
      deck.classList[paused ? 'add' : 'remove']('is-take-paused');   // (a message shows: nothing records)
      this.bar.classList.toggle('is-counting', this.count > 0);
      this.bar.querySelector('.take-stop span').textContent = ui(this.count ? 'take.cancelJoin' : 'take.stop');
      this.bar.querySelector('.take-count').innerHTML = this.count ? '<b class="narr-count">' + this.count + '</b>' : '';   // (made again: each number pops, as in the Narration window)
      if (paused) this.bar.classList.remove('is-away');
      pause.innerHTML = uiIcon(paused ? 'play' : 'pause') + '<span>' + escapeHtml(ui(paused ? 'take.resume' : 'take.pause')) + '</span>';
      if (this.current?.begun) pause.disabled = !!(this.current.pausing || this.current.resuming);
      if (!paused) this.bar.querySelector('.take-label').textContent = ui(this.count ? 'editor.narrationCountingIn' : 'take.recording');
      const toggle = this.bar.querySelector('.take-camera-toggle');
      toggle.textContent = ui('take.camera');
      toggle.setAttribute('aria-pressed', String(!!this.camera));
      const tall = this.options?.shape === 'shorts';   // (fixed camera)
      this.bar.querySelector('.take-camera-move').hidden = !this.camera || tall;
      toggle.hidden = tall;
    },

    /** Keys: Esc never closes the tab; while recording it first closes Settings or the key list, ends the pen, zoom, spotlight, laser, an open picture or the closing grid, else it stops; E is held back.
        While paused, Space or Enter resumes and the other keys wait: a clicker does not move the slide. A focused button of the bar takes Space and Enter itself.
        While asking, counting, stopping or joining every key is held back (Esc cancels the count and stops a join). */
    onKey(event) {
      if (this.phase === 'recording' && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.stopImmediatePropagation();
        event.preventDefault();
        return;
      }
      const busy = this.phase === 'asking' || this.phase === 'counting' || this.phase === 'stopping' || this.phase === 'joining';
      if (!busy && (event.key === 'Enter' || event.key === ' ') && this.card?.contains(event.target)) { event.stopImmediatePropagation(); if (event.repeat) event.preventDefault(); return; }   // (a focused button of the card takes the key, not the talk's Next)
      const press = event.key === 'Enter' || event.key === ' ';
      if (press && (this.phase === 'recording' || this.phase === 'counting') && this.bar?.contains(event.target)) { event.stopImmediatePropagation(); if (event.repeat) event.preventDefault(); return; }
      if (event.key !== 'Escape' && this.phase === 'recording' && this.current?.pausedAt != null) {
        event.stopImmediatePropagation();
        if (event.ctrlKey || event.metaKey || event.altKey || (event.key !== 'F5' && /^(Tab|F\d+)$/.test(event.key))) return;   // (the browser's own: to the bar's buttons, full screen; F5 is blocked)
        event.preventDefault();
        if (press && !event.repeat) this.resume();
        return;
      }
      if (event.key !== 'Escape' && !busy && !(this.phase === 'recording' && KEYS.editor.includes(event.key))) return;
      if (event.key === 'Escape' && this.phase === 'recording' && !event.repeat && (settingsPanel.isOpen() || ink.mode || pointerTools.isPinned() || picturePopout.layer || talkEnd.element)) return;   // (Esc first ends the tool that is on, as in the talk)
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key !== 'Escape' || event.repeat) return;
      if (this.phase === 'recording' && viewerKeys.isOpen()) viewerKeys.close();   // (the hidden list cannot take focus during a recording)
      else if (this.phase === 'recording') this.stop();
      else if (this.phase === 'counting') this.cancelCount();
      else if (this.joining) this.joining.cancelled = true;
    },
