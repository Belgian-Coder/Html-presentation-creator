//@ Section 20e: takeExport and takeRecorder, Record a take: you present the talk yourself in a new tab (keys, clicker, voice, a round camera bubble) and it becomes a video; Retake from a slide records on from there and the runs are joined. Pure helpers takeJoinPlan, takeRetakeCut, takeIsWhole.
//@ uses: editor, editorCanvas, VIDEO_SIZES, VIDEO_AUDIO_BITS, videoMimeChoice, videoBitrate, videoCanRecord, videoFillChoices, videoShareThisTab, videoIsTab, videoRecorder, microphone, canRecordSound, audioContextClass, openIdb, idbRun, askToConfirm, goToSlide, firstSlideOfTalk, currentScene, titleOf, state, stage, deck, scenes, DECK_ID, KEYS, downloadFile, exportFileName, formatMinutesSeconds, uiIcon, markInterface, showToast, runSafely, shownTitle, escapeHtml, ui, editorUi (from 17-editor-core, 18-editor-canvas, 20e-editor-video-export, 16-microphone, 03-helpers, 03c-interface, 08-navigation, 10-talk-routes, 02-state, 09-controls-input, 13-files-import, 03b-icons, 04-texts)
//@ where: editor-only
  /* ---- Record a take ----
     The editor's window (takeExport.open) picks the size, the file type and the corner of the camera bubble, then opens a preview copy of the
     work at #?take=1080&format=auto&camera=bottom-right. That tab (takeRecorder) shows a Start card with the microphone picker. Start shares the
     tab ITSELF (cut to the stage with Element Capture first, so the status bar stays out of the video), asks for the microphone (and the camera
     when the bubble is on) and records while you present as usual: Next, Back, your clicker, your voice. The bubble is part of the stage, so it is
     in the video. Each run of the recorder is a segment with cues [slide name, click, ms]; its pieces are written to this browser's store
     (IndexedDB) at once, so a closed tab loses nothing. Stop (or Esc) shows the slides of the take with their times. Retake from this slide cuts the
     take where that slide began and records on from there. Save video joins the segments by playing them one after the other into one new
     recording (real time; a take of one whole run is its own file), downloads it and empties the store; Discard empties it. Nothing is uploaded
     and nothing is saved in the presentation. */

  const TAKE_CORNERS = ['bottom-right', 'bottom-left', 'top-left', 'top-right'];   // (clockwise: Move camera goes to the next one)
  const TAKE_STORES = { segments: { keyPath: 'id' }, chunks: { keyPath: ['id', 'seq'] } };

  /** The deck id a take is kept under: the `deck=` of the take tab's address (the deck it was opened from), else `own`. */
  function takeDeckOf(hash, own) {
    const match = /[?&]deck=([\w-]+)/.exec(String(hash || ''));
    return match ? match[1] : own;
  }

  /** The joined take from its segments ([{ id, ms, cut, cues: [[slide name, click, ms]] }]; cut: where the segment ends in the take, null for its whole length):
      the pieces to play ({ id, to, start }, each from its own start), the slide visits ({ name, segment, at (ms into its segment), start, length }) and the total in ms. */
  function takeJoinPlan(segments) {
    const pieces = [], slides = [];
    let total = 0;
    segments.forEach((segment, index) => {
      const ms = Math.max(0, Number(segment.ms) || 0), end = segment.cut == null ? ms : Math.max(0, Math.min(ms, segment.cut));
      if (!end) return;
      pieces.push({ id: segment.id, to: end, start: total });
      (segment.cues || []).forEach((cue, at) => {
        const time = at ? Math.max(0, Number(cue[2]) || 0) : 0, last = slides[slides.length - 1];   // (the first cue of a segment holds its start)
        if (time >= end || (at && last && last.segment === index && last.name === cue[0])) return;   // (cut off, or another click of the same slide)
        slides.push({ name: cue[0], segment: index, at: time, start: total + time, length: 0 });
      });
      total += end;
    });
    slides.forEach((slide, at) => { slide.length = (at + 1 < slides.length ? slides[at + 1].start : total) - slide.start; });
    return { pieces, slides, total };
  }
  /** Retake from a visit of takeJoinPlan: the segments kept (the one that holds the visit now ends where the visit began; it goes when that is its start)
      and the ids of the segments that go. */
  function takeRetakeCut(segments, visit) {
    const keep = segments.slice(0, visit.segment).concat(visit.at > 0 ? [Object.assign({}, segments[visit.segment], { cut: visit.at })] : []);
    return { keep, drop: segments.slice(keep.length).map(segment => segment.id) };
  }
  /** True when the take is one segment kept whole: its own file is the video (nothing to join). */
  function takeIsWhole(segments) { return segments.length === 1 && (segments[0].cut == null || segments[0].cut >= segments[0].ms); }

  /* ---- The editor's side: the Record a take window ---- */
  const takeExport = {
    choice: { height: 1080, format: 'auto', camera: 'bottom-right' },   // what was chosen last, while the editor is open

    /** The window: size, file type, the camera bubble's corner, and Open the recording tab. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('take.title'), { icon: 'video' });
      const grid = dialog.querySelector('.editor-template-grid');
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p><div class="picture-options">' +
        '<label class="editor-field"><span class="vid-size-label"></span><select class="vid-size"></select></label>' +
        '<label class="editor-field"><span class="vid-format-label"></span><select class="vid-format"></select></label>' +
        '<label class="editor-field"><span class="take-camera-label"></span><select class="take-camera"></select></label></div>' +
        '<p class="editor-note vid-limits"></p><div class="editor-buttons"><button type="button" class="is-primary vid-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), size = box.querySelector('.vid-size'), format = box.querySelector('.vid-format'), camera = box.querySelector('.take-camera'), go = box.querySelector('.vid-go');
      box.querySelector('.editor-note').textContent = ui('take.intro');
      box.querySelector('.vid-size-label').textContent = ui('video.size');
      box.querySelector('.vid-format-label').textContent = ui('video.format');
      box.querySelector('.take-camera-label').textContent = ui('take.camera');
      box.querySelector('.vid-limits').textContent = ui('take.limits');
      const can = videoFillChoices(size, format);
      camera.appendChild(new Option(ui('take.cameraNone'), ''));
      [['bottom-right', 'fx.set.lsBottomRight'], ['bottom-left', 'fx.set.lsBottomLeft'], ['top-right', 'fx.set.lsTopRight'], ['top-left', 'fx.set.lsTopLeft']].forEach(([corner, key]) => camera.appendChild(new Option(ui(key), corner)));
      size.value = String(this.choice.height);
      camera.value = this.choice.camera;
      if (Array.from(format.options).some(option => option.value === this.choice.format)) format.value = this.choice.format;
      go.textContent = ui('video.record');
      [size, format, camera].forEach(field => field.addEventListener('change', () => { this.choice = { height: Number(size.value), format: format.value, camera: camera.value }; }));
      if (!videoCanRecord() || !videoMimeChoice(can, 'auto', true)) { go.disabled = true; box.querySelector('.vid-limits').textContent = ui('video.unsupported'); }
      go.addEventListener('click', () => this.start());
      size.focus();
    },
    /** Opens the work as it is now in a new tab that records you presenting it. */
    start() {
      editor.closeDialog();
      const opened = editor.openPreviewTab('#?take=' + this.choice.height + '&format=' + encodeURIComponent(this.choice.format) + '&camera=' + this.choice.camera + '&deck=' + encodeURIComponent(DECK_ID));   // (the take is kept under this deck's id: the preview copy has an id of its own each time)
      showToast(editorUi(opened ? 'take.opened' : 'toast.popupBlockedTab'));
    },
  };

  /* ---- The recording tab: a preview copy opened at #?take=… ---- */
  const takeRecorder = {
    TICK_MS: 100,
    options: null,     // { height, format, camera (a corner, '' for none), deck (the id the take is kept under) }
    phase: 'idle',     // idle, asking, recording, stopping, list, joining
    segments: [],      // the take: [{ id, at, ms, cut, cues, mime, partial }] in order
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
      if (this.segments.length) this.showList(); else this.showStart();
    },

    /* ---- Cards ---- */
    /** The tab's card: a title, words, an optional part (a list, the microphone picker) and buttons [[ui key, run, secondary, icon]]. */
    showCard(title, words, part, buttons) {
      this.closeCard();
      const box = this.card = document.createElement('div');
      box.className = 'narrated-start video-card take-card';
      markInterface(box);
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', title);
      box.innerHTML = '<h2></h2><p></p><div class="video-card-buttons"></div>';
      box.querySelector('h2').textContent = title;
      box.querySelector('p').textContent = words;
      if (part) box.insertBefore(part, box.lastChild);
      let first = null;
      buttons.forEach(([key, run, secondary, icon]) => {
        const button = document.createElement('button');
        button.type = 'button';
        if (secondary) button.className = 'is-secondary';
        button.innerHTML = (icon ? uiIcon(icon) : '') + '<span></span>';
        button.querySelector('span').textContent = ui(key);
        button.addEventListener('click', () => runSafely('take', run));
        box.lastChild.appendChild(button);
        first = first || button;
      });
      deck.appendChild(box);
      if (first) first.focus();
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
      this.showCard(ui('take.listTitle', { length: formatMinutesSeconds(plan.total / 1000) }), ui(this.stores ? 'take.listNote' : 'take.listNoteMemory'), list,
        [['take.save', () => this.save(), false, 'download'], ['take.discard', () => this.discard(), true], ['take.closeTab', () => window.close(), true]]);
    },

    /* ---- Recording ---- */
    /** Start (or a retake) at slide `index`: the share of this tab (asked from the click, once a take), the microphone, the camera, then the recorder. */
    begin(index) {
      if (this.phase !== 'idle' && this.phase !== 'list') return;
      if (!videoCanRecord()) { this.showStart('take.unsupported'); return; }
      const [width, height] = VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];
      this.closeCard();
      this.phase = 'asking';
      const live = this.display && this.display.getVideoTracks().some(track => track.readyState === 'live');
      (live ? Promise.resolve(this.display) : videoShareThisTab(width, height)).then(display => this.record(display, index, height), error => {
        this.phase = 'idle';
        this.showStart(error && (error.name === 'NotAllowedError' || error.name === 'AbortError') ? 'take.denied' : 'take.failed', error && error.message);
      });
    },
    /** The share was given: cut it to the stage, add the voice and the camera, and start a new segment at slide `index`. */
    async record(display, index, height) {
      const track = display.getVideoTracks()[0];
      if (!videoIsTab(track)) { display.getTracks().forEach(item => item.stop()); this.phase = 'idle'; this.showStart('take.wrongSurface'); return; }
      if (this.display !== display) {
        this.display = display;
        this.mode = await videoRecorder.narrow(track, true);
        track.addEventListener('ended', () => { if (this.phase === 'recording') this.stop(); });   // (Stop sharing in the browser's bar: what is recorded is kept)
      }
      if (!this.mic && canRecordSound()) {
        this.mic = await microphone.openLive();
        if (!this.mic) showToast(ui('take.noMic'));
      }
      if (this.corner && !await this.cameraOn()) this.corner = '';
      const sound = this.mixed();
      const choice = videoMimeChoice(type => MediaRecorder.isTypeSupported(type), this.options.format, !!sound);
      if (!choice) { this.phase = 'idle'; this.showStart('take.unsupported'); return; }
      let recorder;
      try {
        recorder = new MediaRecorder(new MediaStream([track].concat(sound ? [sound] : [])), { mimeType: choice.type, videoBitsPerSecond: videoBitrate(height), audioBitsPerSecond: VIDEO_AUDIO_BITS });
      } catch (error) { this.phase = 'idle'; this.showStart('take.failed', error && error.message); return; }
      const segment = { id: 'take-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now(), ms: 0, cut: null, cues: [], mime: choice.type, partial: true };
      const current = this.current = { segment, recorder, chunks: [], seq: 0, writes: Promise.resolve(), started: performance.now() };
      recorder.addEventListener('start', () => { current.started = performance.now(); segment.at = Date.now(); });   // (the video's first moment: a kept transcript is timed from it)
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) this.saveChunk(current, event.data); });
      recorder.addEventListener('stop', () => runSafely('take', () => this.finish(current)));
      goToSlide(index);
      deck.classList.add('is-take-recording');
      recorder.start(1000);
      this.phase = 'recording';
      transcriptKeeper.talkStarted();   // (Keep a transcript: the captions listen while the take records)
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
      return this.mixer.destination.stream.getAudioTracks()[0];
    },
    /** Every tenth of a second: a cue when the slide or click changed, and the time in the bar and the title. */
    tick() {
      if (this.phase !== 'recording') return;
      this.mark();
      const ms = takeJoinPlan(this.segments).total + performance.now() - this.current.started, time = formatMinutesSeconds(ms / 1000);
      document.title = ui('take.titleRecording', { time });
      if (this.bar) this.bar.querySelector('.take-time').textContent = time;
    },
    /** A cue [slide name, click, ms into the segment] when the slide or the click changed. */
    mark() {
      const scene = currentScene(), cues = this.current.segment.cues, last = cues[cues.length - 1];
      if (!scene || (last && last[0] === scene.dataset.name && last[1] === state.step)) return;
      cues.push([scene.dataset.name, state.step, Math.max(0, Math.round(performance.now() - this.current.started))]);
      this.journal(this.current);
    },
    /** Stop (the button, Esc, or the share ended): the recorder stops; the segment is kept. */
    stop() {
      if (this.phase !== 'recording') return;
      this.phase = 'stopping';
      clearInterval(this.timer);
      this.mark();
      this.current.segment.ms = Math.round(performance.now() - this.current.started);
      if (this.current.recorder.state !== 'inactive') this.current.recorder.stop(); else this.finish(this.current);
    },
    /** The recorder has stopped: the segment joins the take (in this tab and the store) and the list shows. */
    async finish(current) {
      deck.classList.remove('is-take-recording');
      if (this.bar) { this.bar.remove(); this.bar = null; }
      document.title = this.title;
      const segment = current.segment, blob = new Blob(current.chunks, { type: segment.mime.split(';')[0] });
      segment.partial = false;
      if (blob.size && segment.ms > 0) {
        this.blobs.set(segment.id, blob);
        this.segments.push(segment);
        await current.writes;
        await this.ask('readwrite', store => store.put(segment));
      } else await this.forget([segment.id]);
      this.current = null;
      this.showList();
    },

    /* ---- Retake, save, discard ---- */
    /** Retake from a slide: the take is cut where that slide began, and the recording goes on from that slide. */
    async retake(visit) {
      if (this.phase !== 'list') return;
      const { keep, drop } = takeRetakeCut(this.segments, visit);
      this.segments = keep;
      await this.forget(drop);
      if (keep.length) await this.ask('readwrite', store => store.put(keep[keep.length - 1]));   // (its new end)
      this.begin(Math.max(0, scenes.findIndex(scene => scene.dataset.name === visit.name)));
    },
    /** Save video: the take as one file (joined in real time when it has several parts), downloaded; then the store is emptied. */
    async save() {
      if (this.phase !== 'list' || !this.segments.length) return;
      const mime = this.segments[0].mime, extension = /mp4/.test(mime) ? 'mp4' : 'webm';
      const blob = takeIsWhole(this.segments) ? await this.blobOf(this.segments[0]) : await this.join(takeJoinPlan(this.segments), mime);
      if (!blob || !blob.size) { this.showList(); return; }   // (Esc while joining: the take stays)
      const name = exportFileName('take', extension, exportStem()), length = formatMinutesSeconds(takeJoinPlan(this.segments).total / 1000);
      downloadFile(name, blob, blob.type);
      transcriptKeeper.offerForTake(this.segments.slice(), name.replace(/\.[^.]+$/, ''));   // (a transcript kept while it recorded: its subtitles, timed to the video)
      await this.forget(this.segments.map(segment => segment.id));
      this.segments = [];
      this.release();
      this.phase = 'idle';
      this.showCard(ui('take.savedTitle'), ui('take.saved', { name, mb: (blob.size / 1e6).toFixed(1), length }), null,
        [['take.newTake', () => this.showStart(), false, 'video'], ['take.closeTab', () => window.close(), true]]);
    },
    /** Discard the take (after a question): the store is emptied, the Start card comes back. */
    async discard() {
      if (this.phase !== 'list' || !askToConfirm(ui('take.discardAsk'))) return;
      await this.forget(this.segments.map(segment => segment.id));
      this.segments = [];
      this.phase = 'idle';
      this.showStart();
    },
    /** Plays the pieces of the take one after the other into one new recording (a canvas and a Web Audio track); null when Esc cancelled it. */
    async join(plan, mime) {
      this.phase = 'joining';
      const [width, height] = VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];
      const canvas = document.createElement('canvas'), paint = canvas.getContext('2d'), video = document.createElement('video');
      canvas.width = width;
      canvas.height = height;
      video.playsInline = true;
      const tracks = canvas.captureStream(30).getVideoTracks(), Context = audioContextClass(), context = Context ? new Context() : null;
      if (context) {
        const out = context.createMediaStreamDestination();
        context.createMediaElementSource(video).connect(out);   // (to the recording only: nothing is heard)
        tracks.push(out.stream.getAudioTracks()[0]);
      }
      const recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: videoBitrate(height), audioBitsPerSecond: VIDEO_AUDIO_BITS });
      const chunks = [], job = this.joining = { cancelled: false, done: 0, total: plan.total };
      recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) chunks.push(event.data); });
      let frame = 0;
      const draw = () => { if (video.readyState >= 2) paint.drawImage(video, 0, 0, width, height); frame = requestAnimationFrame(draw); };
      draw();
      this.showCard(ui('take.joiningTitle'), ui('take.joining'), null, [['take.cancelJoin', () => { job.cancelled = true; }, true]]);
      const words = this.card.querySelector('p');
      for (const piece of plan.pieces) {
        if (job.cancelled) break;
        const url = URL.createObjectURL(await this.blobOf(this.segments.find(segment => segment.id === piece.id)));
        video.src = url;
        await new Promise(resolve => { video.onloadeddata = resolve; video.onerror = resolve; });
        if (recorder.state === 'inactive') recorder.start(1000); else recorder.resume();
        await video.play().catch(() => {});
        await new Promise(resolve => {
          const check = () => {
            const at = video.currentTime * 1000, passed = piece.start + Math.min(at, piece.to);
            words.textContent = ui('take.joiningProgress', { percent: Math.round(passed / Math.max(1, plan.total) * 100), left: formatMinutesSeconds((plan.total - passed) / 1000) });
            document.title = ui('take.titleJoining', { percent: Math.round(passed / Math.max(1, plan.total) * 100) });
            if (job.cancelled || video.ended || video.error || at >= piece.to - 30) resolve(); else setTimeout(check, 20);
          };
          check();
        });
        video.pause();
        if (recorder.state === 'recording') recorder.pause();
        URL.revokeObjectURL(url);
      }
      cancelAnimationFrame(frame);
      const stopped = new Promise(resolve => recorder.addEventListener('stop', resolve, { once: true }));
      if (recorder.state !== 'inactive') { recorder.stop(); await stopped; }
      tracks.forEach(track => track.stop());
      if (context) context.close().catch(() => {});
      document.title = this.title;
      this.joining = null;
      this.phase = 'list';
      return job.cancelled ? null : new Blob(chunks, { type: mime.split(';')[0] });
    },
    /** Ends the share, the microphone and the camera (the take stays in the store). */
    release() {
      if (this.current && this.current.recorder.state !== 'inactive') this.stop();
      if (this.display) this.display.getTracks().forEach(track => track.stop());
      if (this.mic) microphone.close(this.mic);
      if (this.mixer) this.mixer.context.close().catch(() => {});
      this.display = this.mic = this.mixer = null;
      this.cameraOff();
      deck.classList.remove('is-video-element');
    },

    /* ---- The camera bubble and the status bar ---- */
    /** Turns the camera on and shows the bubble in its corner (on the stage, so it is in the video); false when there is no picture. */
    async cameraOn() {
      if (!this.camera) {
        try { this.camera = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false }); } catch (error) { showToast(ui('take.noCamera')); return false; }
      }
      if (!this.bubble) {
        const bubble = this.bubble = document.createElement('div');
        bubble.className = 'take-cam';
        bubble.setAttribute('aria-hidden', 'true');
        bubble.setAttribute('data-fx-runtime', '');
        bubble.innerHTML = '<video muted playsinline></video>';
        stage.appendChild(bubble);
      }
      this.bubble.dataset.corner = this.corner || TAKE_CORNERS[0];
      const video = this.bubble.querySelector('video');
      video.srcObject = this.camera;
      video.play().catch(() => {});
      return true;
    },
    /** Turns the camera off and removes the bubble. */
    cameraOff() {
      if (this.camera) this.camera.getTracks().forEach(track => track.stop());
      if (this.bubble) this.bubble.remove();
      this.camera = this.bubble = null;
    },
    /** The bar's Camera button: the bubble on (in the last corner) or off. */
    async toggleCamera() {
      if (this.camera) { this.cameraOff(); this.corner = ''; } else { this.corner = this.corner || this.options.camera || TAKE_CORNERS[0]; if (!await this.cameraOn()) this.corner = ''; }
      this.renderBar();
    },
    /** The bar's Move camera button: the bubble goes to the next corner, clockwise. */
    moveCamera() {
      if (!this.bubble) return;
      this.corner = TAKE_CORNERS[(TAKE_CORNERS.indexOf(this.bubble.dataset.corner) + 1) % TAKE_CORNERS.length];
      this.bubble.dataset.corner = this.corner;
    },
    /** The status bar over the page (outside the stage, so not in the video when the slide is cut out): the red dot, the time, Camera, Move camera, Stop. */
    showBar() {
      const bar = this.bar = document.createElement('div');
      bar.className = 'take-bar';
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
      this.bar.querySelector('.take-camera-move').hidden = !this.camera;
    },

    /** Keys: Esc never leaves the tab (a preview tab closes on Esc); while recording it stops (the take is kept) and E (the editor) is held back, the rest presents as usual.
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
      current.chunks.push(blob);
      const seq = current.seq++;
      current.writes = current.writes.then(() => this.ask('readwrite', store => store.put({ id: current.segment.id, seq, blob }), 'chunks'));
      this.journal(current);
    },
    /** Writes the note of the segment being recorded (its length and cues so far). */
    journal(current) {
      const note = Object.assign({}, current.segment, { cues: current.segment.cues.slice(), ms: current.segment.ms || Math.round(performance.now() - current.started) });
      current.writes = current.writes.then(() => this.ask('readwrite', store => store.put(note)));
    },
    /** The take kept in this browser: its segments in order (one the tab left while recording counts up to its last stored second). */
    async stored() {
      const got = await this.ask('readonly', store => store.getAll());
      return (got && Array.isArray(got.value) ? got.value : []).filter(note => note && typeof note.id === 'string' && note.ms > 0)
        .sort((first, second) => first.at - second.at).map(note => Object.assign(note, { cues: Array.isArray(note.cues) ? note.cues : [] }));
    },
    /** The video of a segment: this tab's copy, else its stored pieces. */
    async blobOf(segment) {
      if (this.blobs.has(segment.id)) return this.blobs.get(segment.id);
      const got = await this.ask('readonly', store => store.getAll(IDBKeyRange.bound([segment.id, 0], [segment.id, Number.MAX_SAFE_INTEGER])), 'chunks');
      const blob = new Blob((got && Array.isArray(got.value) ? got.value : []).sort((first, second) => first.seq - second.seq).map(row => row.blob), { type: String(segment.mime || 'video/webm').split(';')[0] });
      this.blobs.set(segment.id, blob);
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
      const match = /[?&]take=(\d+)/.exec(location.hash);
      if (!match || !deck.hasAttribute('data-preview-copy')) return;
      const read = name => (new RegExp('[?&]' + name + '=([^&]*)').exec(location.hash) || [])[1] || '';
      const options = { height: VIDEO_SIZES[match[1]] ? Number(match[1]) : 1080, format: /^(mp4|webm)$/.test(read('format')) ? read('format') : 'auto', camera: TAKE_CORNERS.includes(read('camera')) ? read('camera') : '', deck: takeDeckOf(location.hash, DECK_ID) };
      setTimeout(() => this.setUp(options).catch(error => console.error('take', error)), 0);   // (after init: section 23)
    },
  };
  takeRecorder.fromAddress();   // (read now: the first slide changes the address)
