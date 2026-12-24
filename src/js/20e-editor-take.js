//@ Section 20e: takeRecorder, Record a take (its window and its pure helpers: 20e-editor-take-window): you present the talk yourself in a new tab (keys, clicker, voice, a round camera bubble) and it becomes a video; Retake from a slide records on from there and the runs are joined.
//@ uses: takeRetakenElsewhere, takeDeckOf, wakeSound, takeLetGo, takeJoinPlan, takeRetakeCut, takeIsWhole, outputScope, cameraBubble, CAMERA_CORNERS, cameraNext, editor, editorCanvas, VIDEO_SIZES, VIDEO_AUDIO_BITS, videoMimeChoice, videoBitrate, videoCanRecord, videoFormatFields, VIDEO_FORMAT_FIELDS, videoAddressOptions, SHORTS, shortsComposer, shortsDecode, recordingCard, videoShareThisTab, videoIsTab, videoRecorder, microphone, canRecordSound, audioContextClass, openIdb, idbRun, askToConfirm, goToSlide, firstSlideOfTalk, currentScene, titleOf, state, stage, deck, scenes, DECK_ID, KEYS, downloadFile, exportFileName, formatMinutesSeconds, uiIcon, markInterface, showToast, runSafely, shownTitle, escapeHtml, ui (from 20e-editor-take-shorts, 20e-editor-take-window, 20e-editor-output-scope, 07-fx-live-camera, 17-editor-core-editor, 18-editor-canvas, 20e-editor-video-export, 16-microphone, 03-helpers, 03c-interface, 08-navigation, 10-talk-routes, 02-state, 09-controls-input, 13-files-import, 03b-icons, 04-texts, 03-helpers-data)
//@ where: editor-only
  /* ---- Record a take ----
     The editor's window (takeExport.open) picks size, type and corner, then opens a preview copy at
     #?take=1080&format=auto&camera=bottom-right. That tab (takeRecorder) shares itself (cut to the stage with Element Capture first, so the status
     bar stays out), asks for the microphone (and camera) and records while you present; the bubble is part of the stage. Each run is a segment with
     cues [slide name, click, ms], written to IndexedDB at once, so a closed tab loses nothing. Retake cuts at a slide and records on.
     Save video plays the segments one after the other into one new recording (one whole run is its own file), downloads it and empties the store;
     Discard empties it. Nothing is uploaded. */

  const TAKE_STORES = { segments: { keyPath: 'id' }, chunks: { keyPath: ['id', 'seq'] } };

  /* ---- The recording tab: a preview copy opened at #?take=… ---- */
  const takeRecorder = {
    TICK_MS: 100,
    options: null,     // { height, format, camera (a corner, '' for none), deck (the id the take is kept under) }
    phase: 'idle',     // idle, asking, recording, stopping, list, joining, saving (also while discarding)
    leftInStore: [],   // ids of old parts still in the store, because a retake could not be written there: they go with the take
    segments: [],      // the take: [{ id, at, ms, cut, cues, mime, partial }] in order
    storeIsOld: false,   // true once a retake was not written there: the store holds the take as it was before it, so later retakes stay out of it too
    blobs: new Map(),  // segment id -> its video (this tab's copy of what the store holds)
    current: null,     // the segment being recorded: { segment, recorder, chunks, seq, writes, started }
    display: null,     // the share of this tab (kept between the runs of one take: a retake asks nothing again)
    mic: null,         // the microphone (microphone.openLive)
    camera: null,      // the camera stream of the bubble
    mixer: null,       // { context, destination }: the tab's sound and the voice in one track
    corner: '',
    mode: '',          // element, region or tab: what the recording shows (videoRecorder.narrow)
    card: null,
    bar: null,
    bubble: null,
    timer: 0,
    joining: null,     // { cancelled, done, total } while the take is joined
    dbPromise: null,
    title: '',

    /** At start-up of a tab opened by Record a take: the kept take (from an earlier visit) or the Start card. */
    async setUp(options) {
      this.options = options;
      this.corner = options.camera;
      this.title = document.title;
      deck.classList.add('is-take');
      window.addEventListener('keydown', event => this.onKey(event), true);
      window.addEventListener('pagehide', () => this.release());
      this.segments = await this.stored();
      if (this.segments.length) this.options.shape = this.segments[0].shape || '';   // (a kept take keeps its shape)
      if (this.segments.length) this.showList(); else this.showStart();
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
      const picker = document.createElement('div');
      picker.className = 'take-mic';
      if (canRecordSound()) picker.appendChild(microphone.picker(true));
      this.showCard(problem ? ui('take.problemTitle') : editorTitle(), problem ? ui(problem, { error: detail || '' }) : ui('take.cardNote'), picker,
        [['take.start', () => this.begin(firstSlideOfTalk()), false, 'video'], ['take.closeTab', () => window.close(), true]]);
    },
    /** The take so far: every slide visit with its time and Retake from here, then Save video, Discard and Close. */
    showList() {
      this.phase = 'list';
      const plan = takeJoinPlan(this.segments);
      const list = document.createElement('ol');
      list.className = 'take-slides';
      plan.slides.forEach(visit => {
        const scene = scenes.find(item => item.dataset.name === visit.name), line = document.createElement('li');
        line.innerHTML = '<span class="take-slide-name"></span><span class="take-slide-time"></span><button type="button" class="is-secondary"></button>';
        line.querySelector('.take-slide-name').textContent = scene ? titleOf(scene) : visit.name;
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
      if (!cut) { this.release(); this.showStart(problem, detail); return; }   // (nothing records: the share, microphone and camera go off)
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
      if (this.display !== display) {
        if (this.mixer) { this.mixer.context.close().catch(() => {}); this.mixer = null; }   // (round 319: the old mix hears only the old share)
        if (this.display && this.display.getTracks) this.display.getTracks().forEach(item => item.stop());
        this.display = display;
        this.mode = await videoRecorder.narrow(track, this.options.shape !== 'shorts');   // (vertical: the composer gets no frames of an element share in some browsers)
        if (this.mode === 'other') { this.display = null; display.getTracks().forEach(item => item.stop()); return this.notStarted('take.wrongSurface', '', cut); }
        track.addEventListener('ended', () => { if (this.phase === 'recording') this.stop(); });   // (Stop sharing in the browser's bar: what is recorded is kept)
      }
      if (!this.mic && canRecordSound()) {
        this.mic = await microphone.openLive();
        if (!this.mic) showToast(ui('take.noMic'));
      }
      if (this.corner && !await this.cameraOn()) this.corner = '';
      const shorts = this.options.shape === 'shorts';
      const sound = this.mixed();
      const choice = videoMimeChoice(type => MediaRecorder.isTypeSupported(type), this.options.format, !!sound);
      if (!choice) { this.notStarted('take.unsupported', '', cut); return; }
      if (cut && await takeRetakenElsewhere(this)) return;
      let recorder;
      try {
        if (shorts) this.composer = shortsComposer.start(display, this.camera, this.options.crops, this.mode);
        recorder = new MediaRecorder(new MediaStream([shorts ? this.composer.track : track].concat(sound ? [sound] : [])), { mimeType: choice.type, videoBitsPerSecond: videoBitrate(height), audioBitsPerSecond: VIDEO_AUDIO_BITS });
      } catch (error) { this.composeOff(); this.notStarted('take.failed', error && error.message, cut); return; }
      const segment = { id: 'take-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ms: 0, cut: null, cues: [], mime: choice.type, partial: true };
      if (shorts) segment.shape = 'shorts';
      const session = this.segments.length ? this.segments[0].session : segment.id;   // (a retake stays in its take; another tab records another)
      if (session) segment.session = session;
      if (cut) segment.retakes = { keep: cut.keep.map(kept => [kept.id, kept.cut]), drop: cut.drop };   // (the old end goes once the new one is there)
      const current = this.current = { segment, recorder, cut, chunks: [], seq: 0, writes: Promise.resolve(), started: performance.now() };
      if (cut && this.storeIsOld) current.unkept = current.forgotten = true;   // (the store keeps the older, whole take)
      recorder.addEventListener('start', () => { current.started = performance.now(); segment.at = Date.now(); segment.cues = segment.cues.slice(-1).map(([name, step]) => [name, step, 0]); });   // (the video's first moment: a kept transcript is timed from it, and the slide then shown is its first one)
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) this.saveChunk(current, event.data); });
      recorder.addEventListener('stop', () => runSafely('take', () => this.finish(current)));
      recorder.addEventListener('error', () => { if (this.current === current) { current.failed = true; this.stop(true); } });
      goToSlide(index); if (state.step) goToStep(0);
      deck.classList.add('is-take-recording');
      try { recorder.start(1000); } catch (error) { deck.classList.remove('is-take-recording'); this.current = null; this.composeOff(); this.notStarted('take.failed', error && error.message, cut); return; }   // (the share ended just now)
      this.phase = 'recording';
      const heard = liveCaptions.on;
      transcriptKeeper.talkStarted();
      if (!heard && liveCaptions.on) this.startedCaptions = true;   // (Keep a transcript: the captions listen while the take records)
      this.mark();
      this.showBar();
      this.timer = setInterval(() => runSafely('take', () => this.tick()), this.TICK_MS);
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
      const ms = takeJoinPlan(this.current.cut ? this.current.cut.keep : this.segments).total + performance.now() - this.current.started, time = formatMinutesSeconds(ms / 1000);
      document.title = ui('take.titleRecording', { time });
      if (this.bar) this.bar.querySelector('.take-time').textContent = time;
      if (this.bar && this.options.shape === 'shorts') {
        const label = ms >= SHORTS.maxMs ? 'take.shortsOver' : ms >= SHORTS.warnMs ? 'take.shortsNear' : 'take.recording';
        this.bar.classList.toggle('is-long', label !== 'take.recording');
        this.bar.querySelector('.take-label').textContent = ui(label);
      }
    },
    /** The vertical picture's composer goes (with its preview). */
    composeOff() { if (this.composer) { this.composer.stop(); this.composer = null; } },
    /** A cue [slide name, click, ms into the segment] when the slide or the click changed. */
    mark() {
      const scene = currentScene(), cues = this.current.segment.cues, last = cues[cues.length - 1];
      if (!scene || (last && last[0] === scene.dataset.name && last[1] === state.step)) return;
      cues.push([scene.dataset.name, state.step, Math.max(0, Math.round(performance.now() - this.current.started))]);
      this.journal(this.current);
    },
    /** Stop (the button, Esc, the share ended, or `failed`: the recorder gave an error): the recorder stops; the segment is kept, also when no stop event comes. */
    stop(failed) {
      if (this.phase !== 'recording') return;
      this.phase = 'stopping';
      clearInterval(this.timer);
      this.mark();
      const current = this.current, end = () => runSafely('take', () => this.finish(current));
      current.segment.ms = Math.round(performance.now() - current.started);
      setTimeout(() => { if (this.current === current) end(); }, failed ? 2500 : 15000);   // (finish runs once)
      try { if (current.recorder.state !== 'inactive') current.recorder.stop(); } catch (error) { end(); }
    },
    /** The recorder stopped (Stop or error): the segment joins the take and the list shows. A retake replaces the old end only if it holds sound. */
    async finish(current) {
      if (current.finished) return;
      current.finished = true;
      this.phase = 'stopping';
      clearInterval(this.timer);
      this.composeOff();
      deck.classList.remove('is-take-recording');
      if (this.bar) { this.bar.remove(); this.bar = null; }
      document.title = this.title;
      this.stopCaptions();
      const segment = current.segment, blob = new Blob(current.chunks, { type: segment.mime.split(';')[0] });
      segment.partial = false;
      segment.ms = segment.ms || Math.round(performance.now() - current.started);
      if (blob.size && segment.ms > 0 && !(current.cut && current.failed)) {   // (failed: old end)
        this.blobs.set(segment.id, blob);
        await current.writes;
        const noted = current.unkept ? null : await this.ask('readwrite', store => store.put(segment));   // (pieces are missing: never a note of the whole length)
        if (current.cut && this.stores && (current.unkept || !noted || this.storeIsOld)) {   // (storage full, now or earlier: the store keeps the old take, this tab the new end)
          const pieces = current.cut.drop;
          this.leftInStore.push(...pieces);
          this.storeIsOld = true;
          this.segments = current.cut.keep;
          if (!current.forgotten) await this.forget([segment.id]);
          this.blobs.set(segment.id, blob);
          showToast(ui('take.notKept'));
        } else if (current.cut) {
          await this.drop(current.cut);
          delete segment.retakes;
          await this.ask('readwrite', store => store.put(segment));
        } else if (this.stores && (current.unkept || !noted)) {   // (storage full at a first recording: the pieces that fit stay)
          this.storeIsOld = true;
          const part = Object.assign({}, segment, { partial: true, ms: Math.min(segment.ms, (current.kept || 0) * 1000) });
          if (!current.kept || (!(await this.ask('readwrite', store => store.put(part))) && !current.noted)) {   // (nothing the list could show stays in the store: this tab keeps its copy)
            await this.forget([segment.id]);
            this.blobs.set(segment.id, blob);
          }
          showToast(ui('take.notKept'));
        }
        this.segments.push(segment);
      } else {
        await current.writes;
        await this.forget([segment.id]);
        if (current.cut) showToast(ui('take.retakeEmpty'));
      }
      this.current = null;
      if (this.segments.length) { this.showList(); return; }
      this.release();   // (the shared tab, the microphone and the camera go off)
      this.phase = 'idle';   // (a first take that holds nothing: back to Start, not an empty list)
      this.showStart('take.empty');
    },

    /* ---- Retake, save, discard ---- */
    /** Retake from a slide: the recording goes on from that slide, and once it is there the take is cut where that slide began. */
    retake(visit) {
      if (this.phase !== 'list') return;
      this.begin(Math.max(0, scenes.findIndex(scene => scene.dataset.name === visit.name)), takeRetakeCut(this.segments, visit));
    },
    /** The end of the take goes, in this tab and in the store (a retake took its place). */
    async drop({ keep, drop }) {
      this.segments = keep;
      await this.forget(drop);
      if (keep.length) await this.ask('readwrite', store => store.put(keep[keep.length - 1]));   // (its new end)
    },
    /** Save video: the take as one file (joined in real time when it has several parts), downloaded (the store stays until New take or Close tab). */
    async save() {
      if (this.phase !== 'list' || !this.segments.length) return;
      const mime = this.segments[0].mime;
      this.phase = 'saving';   // (a second press, Discard or Retake does nothing while the take is read and saved)
      try {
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
      this.showCard(ui('take.savedTitle'), ui('take.saved', { name, mb: (blob.size / 1e6).toFixed(1), length }) + (this.options.shape === 'shorts' && takeJoinPlan(this.segments).total > SHORTS.maxMs ? ' ' + ui('take.shortsOver') : ''), null,
        [['take.again', () => downloadFile(name, blob, blob.type), false, 'download'], ['take.newTake', () => takeLetGo(this, () => this.showStart()), true], ['take.closeTab', () => takeLetGo(this, () => window.close()), true]]);
    },
    /** Discard the take (after a question): the store is emptied, the Start card comes back. */
    async discard() {
      if (this.phase !== 'list' || !askToConfirm(ui('take.discardAsk'))) return;
      this.phase = 'saving';   // (no Save video or Retake while the take goes)
      await this.forget(this.segments.map(segment => segment.id).concat(this.leftInStore.splice(0)));
      this.storeIsOld = false;
      this.segments = [];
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
      const [width, height] = this.options.shape === 'shorts' ? SHORTS.size : VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];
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
      if (liveCaptions.on) liveCaptions.stop();
    },
    /** Ends the share, the microphone and the camera (the take stays in the store). */
    release() {
      this.stopCaptions();
      if (this.current && this.current.recorder.state !== 'inactive') this.stop();
      if (this.display) this.display.getTracks().forEach(track => track.stop());
      if (this.mic) microphone.close(this.mic);
      if (this.mixer) this.mixer.context.close().catch(() => {});
      this.display = this.mic = this.mixer = null;
      this.composeOff();
      this.cameraOff();
      deck.classList.remove('is-video-element');
    },

    /* ---- The camera bubble and the status bar ---- */
    /** Turns the camera on and shows the bubble in its corner (on the stage, so it is in the video); false when there is no picture. */
    async cameraOn() {
      if (!this.camera) {
        const ask = this.asking = this.asking || (this.options.shape === 'shorts' ? navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false }) : cameraBubble.open());   // (one camera, also when the button is pressed twice)
        let camera;
        try { camera = await ask; } catch (error) { if (this.asking === ask) { this.asking = null; showToast(ui('take.noCamera')); } return false; }
        if (this.camera !== camera) {
          if (this.asking !== ask) { cameraBubble.stop(camera); return false; }   // (turned off or let go meanwhile)
          this.asking = null;
          this.camera = camera;
        }
      }
      if (this.options.shape === 'shorts') return true;   // (the camera is drawn into the picture, not on the stage)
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
    /** The status bar over the page (outside the stage, so not in the video when the slide is cut out): the red dot, the time, Camera, Move camera, Stop. */
    showBar() {
      const bar = this.bar = document.createElement('div');
      bar.className = 'take-bar' + (this.options.shape === 'shorts' ? ' is-tucked' : '');   // (vertical: the share is a region of the tab, so the bar hides until pointed at)
      markInterface(bar);
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', ui('take.recording'));
      bar.innerHTML = '<i class="take-dot" aria-hidden="true"></i><span class="take-label"></span><span class="take-time">0:00</span>' +
        '<button type="button" class="take-camera-toggle"></button><button type="button" class="take-camera-move"></button><button type="button" class="take-stop"></button>';
      bar.querySelector('.take-label').textContent = ui('take.recording');
      bar.querySelector('.take-camera-move').textContent = ui('take.moveCamera');
      bar.querySelector('.take-stop').innerHTML = uiIcon('stop') + '<span>' + escapeHtml(ui('take.stop')) + '</span>';
      bar.querySelector('.take-camera-toggle').addEventListener('click', () => runSafely('take', () => this.toggleCamera()));
      bar.querySelector('.take-camera-move').addEventListener('click', () => this.moveCamera());
      bar.querySelector('.take-stop').addEventListener('click', () => this.stop());
      bar.addEventListener('click', event => { if (event.detail && event.target.closest('button')) event.target.closest('button').blur(); });   // (a key press after it goes to the talk)
      deck.appendChild(bar);
      this.renderBar();
    },
    /** The Camera button says whether the bubble is on; Move camera only shows with it. */
    renderBar() {
      if (!this.bar) return;
      const toggle = this.bar.querySelector('.take-camera-toggle');
      toggle.textContent = ui('take.camera');
      toggle.setAttribute('aria-pressed', String(!!this.camera));
      this.bar.querySelector('.take-camera-move').hidden = !this.camera || this.options.shape === 'shorts';
      toggle.hidden = this.options.shape === 'shorts';   // (fixed for a vertical take: the slide would jump)
    },

    /** Keys: Esc never closes the tab; while recording it stops and E is held back.
        While asking, stopping or joining every key is held back (Esc stops a join). */
    onKey(event) {
      const busy = this.phase === 'asking' || this.phase === 'stopping' || this.phase === 'joining';
      if (event.key !== 'Escape' && !busy && !(this.phase === 'recording' && KEYS.editor.includes(event.key))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key !== 'Escape' || event.repeat) return;
      if (this.phase === 'recording') this.stop();
      else if (this.joining) this.joining.cancelled = true;
    },

    /* ---- This browser's store (IndexedDB): a note per segment, its video in pieces of a second ---- */
    stores: false,     // true once the store answered (else the take lives in this tab only)
    /** The database: a promise of it, or of null where the browser has none (a preview tab may have no storage). */
    open() {
      if (!this.dbPromise) this.dbPromise = openIdb('deck-takes', 1, TAKE_STORES, this.owner()).then(async db => { this.stores = true; await this.adoptOld(db); return db; }).catch(() => null);
      return this.dbPromise;
    },
    /** The deck id this take is kept under (the deck that opened the tab). */
    owner() { return (this.options && this.options.deck) || DECK_ID; },
    /** Once: a take kept under this tab's own id (before takes were kept per deck) moves into the deck's store, then the old store goes. */
    async adoptOld(db) {
      const oldName = DECK_ID + '-deck-takes';
      if (this.owner() === DECK_ID || !indexedDB.databases) return;
      const names = await indexedDB.databases().then(list => list.map(item => item.name)).catch(() => []);
      if (!names.includes(oldName)) return;
      try {
        const old = await openIdb('deck-takes', 1, TAKE_STORES);
        const [notes, chunks] = await Promise.all([idbRun(old, 'segments', 'readonly', store => store.getAll()), idbRun(old, 'chunks', 'readonly', store => store.getAll())]);
        await idbRun(db, ['segments', 'chunks'], 'readwrite', (segments, pieces) => { notes.forEach(note => segments.put(note)); chunks.forEach(piece => pieces.put(piece)); });
        old.close();
        indexedDB.deleteDatabase(oldName);
      } catch (error) { console.warn('take: old store', error); }
    },
    /** One request on a store, as a promise of { value } (null when it failed). */
    async ask(mode, make, storeName = 'segments') {
      const db = await this.open();
      if (!db) return null;
      try { return { value: await idbRun(db, storeName, mode, make) }; } catch (error) { return null; }
    },
    /** Writes one piece of video (in order with the other writes of its segment) and the segment's note. */
    saveChunk(current, blob) {
      if (current.finished) return;   // (data after the segment was closed: its note stays as finish left it)
      current.chunks.push(blob);
      const seq = current.seq++;
      current.writes = current.writes.then(() => current.unkept ? null : this.ask('readwrite', store => store.put({ id: current.segment.id, seq, blob }), 'chunks')).then(written => { if (!written) current.unkept = true; else if (!current.unkept) current.kept = (current.kept || 0) + 1; });   // (no piece after a gap)
      this.journal(current);
    },
    /** Writes the note of the segment being recorded (its length and cues so far). */
    journal(current) {
      const note = Object.assign({}, current.segment, { cues: current.segment.cues.slice(), ms: current.segment.ms || Math.round(performance.now() - current.started) });
      current.writes = current.writes.then(async () => {
        if (current.unkept && current.segment.retakes) { if (!current.forgotten) { current.forgotten = true; await this.forget([note.id]); } return; }   // (a retake that does not fit: the old take stays whole, also when the tab closes now)
        if (current.unkept && !current.kept) { await this.ask('readwrite', store => store.delete(note.id)); return; }   // (no video stored: no note)
        if (current.unkept) note.ms = Math.min(note.ms, current.kept * 1000);
        if (await this.ask('readwrite', store => store.put(note))) current.noted = true;
      });
    },
    /** The take kept in this browser: its segments in order (one the tab left while recording counts up to its last stored second). */
    async stored() {
      const got = await this.ask('readonly', store => store.getAll());
      let notes = (got && Array.isArray(got.value) ? got.value : []).filter(note => note && typeof note.id === 'string' && note.ms > 0)
        .sort((first, second) => first.at - second.at).map(note => Object.assign(note, { cues: Array.isArray(note.cues) ? note.cues : [] }));
      const newest = notes[notes.length - 1];
      if (newest) notes = notes.filter(note => note.session === newest.session);   // (two tabs record apart: the newest take; an older one shows after Discard)
      for (const note of notes.filter(note => note.retakes)) {   // (closed during a retake: it replaces the old end if it holds video)
        const { keep, drop } = note.retakes;
        if (!(await this.blobOf(note)).size) {
          notes = notes.filter(other => other !== note);
          const pieces = await this.ask('readonly', store => store.count(IDBKeyRange.bound([note.id, 0], [note.id, Number.MAX_SAFE_INTEGER])), 'chunks');
          if (pieces && !pieces.value) await this.forget([note.id]);   // (it never held anything; a read that failed is tried again next time)
          continue;
        }
        notes = notes.filter(other => !drop.includes(other.id));
        keep.forEach(([id, cut]) => { const kept = notes.find(other => other.id === id); if (kept) kept.cut = cut; });
        await this.drop({ keep: notes.filter(other => keep.some(([id]) => id === other.id)), drop });
        delete note.retakes;
        await this.ask('readwrite', store => store.put(note));
      }
      return notes;
    },
    /** The video of a segment: this tab's copy, else its stored pieces. */
    async blobOf(segment) {
      if (this.blobs.has(segment.id)) return this.blobs.get(segment.id);
      const got = await this.ask('readonly', store => store.getAll(IDBKeyRange.bound([segment.id, 0], [segment.id, Number.MAX_SAFE_INTEGER])), 'chunks');
      const blob = new Blob((got && Array.isArray(got.value) ? got.value : []).sort((first, second) => first.seq - second.seq).map(row => row.blob), { type: String(segment.mime || 'video/webm').split(';')[0] });
      if (blob.size) this.blobs.set(segment.id, blob);   // (a read that failed is tried again)
      return blob;
    },
    /** Deletes segments: their notes, their pieces and this tab's copies. */
    async forget(ids) {
      for (const id of ids) {
        this.blobs.delete(id);
        await this.ask('readwrite', store => store.delete(id));
        await this.ask('readwrite', store => store.delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER])), 'chunks');
      }
    },

    /** A preview copy opened by Record a take (#?take=1080&format=auto&camera=bottom-right) starts its Start card once the page has started. */
    fromAddress() {
      const found = videoAddressOptions('take');
      if (!found) return;
      const camera = found.read('camera'), shape = found.read('shape') === 'shorts' ? 'shorts' : '', options = { shape, crops: shortsDecode(found.read('crops')), height: found.height, format: found.format, camera: CAMERA_CORNERS.includes(camera) ? camera : '', deck: takeDeckOf(location.hash, DECK_ID) };
      setTimeout(() => this.setUp(options).catch(error => console.error('take', error)), 0);   // (after init: section 23)
    },
  };
  takeRecorder.fromAddress();   // (read now: the first slide changes the address)
