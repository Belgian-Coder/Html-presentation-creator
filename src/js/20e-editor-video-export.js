//@ Section 20e: videoExport, File › Share and export… as video…: the deck plays by itself in a new tab that records its own slide (screen share of this tab, cut to the stage) into a WebM or MP4 file.
//@ uses: outputScope, isTouchScreen, editor, editorCanvas, editorLanguages, deckLanguages, narratedPlay, stepsOf, clicksLeft, goNext, goToSlide, nextPlayedIndex, isBreakSlide, currentScene, state, stage, deck, scenes, downloadFile, exportFileName, formatMinutesSeconds, uiIcon, markInterface, showToast, runSafely, shownTitle (from 20e-editor-output-scope, 17-editor-core-editor, 18-editor-canvas, 16-booth-captions, 03-helpers, 10-timer, 08-navigation, 10-talk-routes, 02-state, 13-files-import, 03b-icons, 03c-interface, 17-editor-languages, 04b-languages, 16-narrated-play, 08-navigation-2, 04-texts)
//@ where: editor-only
  /* ---- Export as video ----
     The editor's window (videoExport.open) picks the size (1080p, 720p), the file type (MP4 or WebM, as this browser can write them)
     and the pace, then opens a preview copy of the work at #?video=1080&format=mp4&pace=0. That tab (videoRecorder) asks for a Start
     click, shares ITSELF (getDisplayMedia with preferCurrentTab), cuts the picture to the stage (Region Capture: cropTo, else Element
     Capture: restrictTo, else the whole tab), records it with MediaRecorder and plays the deck by itself: each slide's clicks spread
     over its planned time (data-estimate), or the narration (narratedPlay) in a narrated deck, its voice included. It is a real
     recording: it takes as long as the talk. Esc cancels; at the end the file downloads. Nothing here is saved in the presentation.
     A later option: WebCodecs (VideoEncoder) could draw still copies frame by frame, faster than real time; not done. */

  /** The file types a recording may use, best first: [with sound, without sound] for MP4 (H.264/AAC) and WebM (VP9 or VP8/Opus). */
  const VIDEO_TYPES = {
    mp4: [['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.640028'], ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F'], ['video/mp4', 'video/mp4']],
    webm: [['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9'], ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8'], ['video/webm', 'video/webm']],
  };
  /** The video sizes offered: height -> [width, height]. */
  const VIDEO_SIZES = { 1080: [1920, 1080], 720: [1280, 720] };
  const VIDEO_AUDIO_BITS = 128000;
  const VIDEO_PACES = [0, 3, 5, 8, 12];   // seconds a slide (0: the planned time of each slide)

  /** The best type this browser can record: `isSupported` is MediaRecorder.isTypeSupported; `format` 'mp4', 'webm' or 'auto' (MP4 first: it plays almost everywhere).
      Returns { type, extension, asked (false: the other format had to be used) }, or null when the browser can record neither. */
  function videoMimeChoice(isSupported, format, withAudio) {
    const order = format === 'webm' ? ['webm', 'mp4'] : ['mp4', 'webm'];
    for (const kind of order) {
      for (const pair of VIDEO_TYPES[kind]) {
        const type = pair[withAudio ? 0 : 1];
        let fine = false;
        try { fine = !!isSupported(type); } catch (e) { fine = false; }
        if (fine) return { type, extension: kind, asked: format === 'auto' || kind === order[0] };
      }
    }
    return null;
  }
  /** Bits a second of the picture for a video `height` pixels high (1080p: 8 Mbit/s, 720p: 5 Mbit/s). */
  function videoBitrate(height) { return height >= 1080 ? 8000000 : 5000000; }
  /** About how many MB one minute of video takes at that height (the most: a calm slide often needs less). */
  function videoMegabytesPerMinute(height) { return Math.round((videoBitrate(height) + VIDEO_AUDIO_BITS) * 60 / 8 / 1e6); }

  /** When the clicks of one slide come and how long it stays, in seconds ({ steps: [times], length }).
      `slide`: { steps, estimate, narrationLength, narrationSteps }; `pace`: { seconds (0: planned), defaultSeconds, minStepSeconds, narrated, gapSeconds }.
      A narrated deck follows the narration (its marked click times, the rest spread over the rest of the sound, then a short gap; a slide without a
      voice waits its planned time); otherwise the slide's time (planned, or the pace) is split evenly over its clicks, never less than minStepSeconds a click. */
  function videoSlidePlan(slide, pace) {
    const count = Math.max(0, Math.floor(slide.steps || 0)), estimate = slide.estimate > 0 ? slide.estimate : 0;
    if (pace.narrated && slide.narrationLength > 0) {
      const length = slide.narrationLength, lastGap = 0.5;
      const times = (slide.narrationSteps || []).filter(time => Number.isFinite(time) && time >= 0).slice(0, count).map(time => Math.min(time, Math.max(0, length - lastGap)));
      const left = count - times.length, last = times.length ? times[times.length - 1] : 0;
      for (let at = 1; at <= left; at++) times.push(length > last ? last + (length - last) * at / (left + 1) : last + 2 * at);
      return { steps: times, length: length + (pace.gapSeconds || 0) };
    }
    const wanted = pace.narrated ? (estimate || pace.defaultSeconds) : pace.seconds > 0 ? pace.seconds : (estimate || pace.defaultSeconds);
    const length = Math.max(wanted, (count + 1) * (pace.minStepSeconds || 0));
    const steps = [];
    for (let at = 1; at <= count; at++) steps.push(length * at / (count + 1));
    return { steps, length };
  }
  /** The whole video: every slide's plan and its start, and the total in seconds ({ slides: [{ name, start, length, steps }], total }). */
  function videoTimeline(slides, pace) {
    let start = 0;
    const list = slides.map(slide => {
      const plan = videoSlidePlan(slide, pace), entry = { name: slide.name || '', start, length: plan.length, steps: plan.steps };
      start += plan.length;
      return entry;
    });
    return { slides: list, total: start };
  }

  /** What the plan needs to know of one slide (a live slide or one of the editor's model; `code`: the narration it plays in that language). */
  function videoSlideInfo(scene, code = '') {
    const at = name => deckLanguages.narrationName(name, deckLanguages.narrationSource(scene, code) || '');
    return {
      name: scene.getAttribute('data-name') || '',
      steps: stepsOf(scene),
      estimate: parseFloat(scene.getAttribute('data-estimate')) || 0,
      narrationLength: scene.hasAttribute(at('data-narration')) ? parseFloat(scene.getAttribute(at('data-narration-length'))) || 0 : 0,
      narrationSteps: String(scene.getAttribute(at('data-narration-steps')) || '').split(',').map(text => parseFloat(text)),
    };
  }
  /** The pace of a recording: `seconds` a slide (0: planned), narrated or not. */
  function videoPace(seconds, narrated) { return { seconds: seconds || 0, defaultSeconds: narratedPlay.DEFAULT_SECONDS, minStepSeconds: 1.5, narrated: !!narrated, gapSeconds: narratedPlay.GAP_MS / 1000 }; }
  /** Fills the Size and File type lists of a video window (Export as video, Record a take); returns the test of a file type (MediaRecorder.isTypeSupported). */
  function videoFillChoices(size, format) {
    Object.keys(VIDEO_SIZES).sort((a, b) => b - a).forEach(height => size.appendChild(new Option(ui('video.sizeOption', { height, mb: videoMegabytesPerMinute(Number(height)) }), height)));
    const can = type => window.MediaRecorder && MediaRecorder.isTypeSupported(type);
    format.appendChild(new Option(ui('video.formatAuto'), 'auto'));
    if (videoMimeChoice(can, 'mp4', true) && videoMimeChoice(can, 'mp4', true).extension === 'mp4') format.appendChild(new Option(ui('video.formatMp4'), 'mp4'));
    if (videoMimeChoice(can, 'webm', true) && videoMimeChoice(can, 'webm', true).extension === 'webm') format.appendChild(new Option(ui('video.formatWebm'), 'webm'));
    return can;
  }
  /** Asks to share this tab (getDisplayMedia, straight from a click) at about width × height, with its sound: a promise of the stream. */
  function videoShareThisTab(width, height) {
    try {
      return navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser', width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 30, max: 30 } },
        audio: true, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude', systemAudio: 'exclude', monitorTypeSurfaces: 'exclude',
      });
    } catch (error) { return Promise.reject(error); }
  }
  /** True when a shared stream shows a browser tab (a window or a whole screen was not chosen). */
  function videoIsTab(track) { return !!track && !(track.getSettings && track.getSettings().displaySurface && track.getSettings().displaySurface !== 'browser'); }
  /** The size and file type fields of a video window (Export as video, Record a take) in `box`: labelled, filled (videoFillChoices) and set to the last `choice`; returns the test of a file type. */
  function videoFormatFields(box, choice) {
    const size = box.querySelector('.vid-size'), format = box.querySelector('.vid-format');
    box.querySelector('.vid-size-label').textContent = ui('video.size');
    box.querySelector('.vid-format-label').textContent = ui('video.format');
    const can = videoFillChoices(size, format);
    size.value = String(choice.height);
    if (Array.from(format.options).some(option => option.value === choice.format)) format.value = choice.format;
    return can;
  }
  /** The markup of the size and file type fields (videoFormatFields fills them). */
  const VIDEO_FORMAT_FIELDS = '<label class="editor-field"><span class="vid-size-label"></span><select class="vid-size"></select></label>' +
    '<label class="editor-field"><span class="vid-format-label"></span><select class="vid-format"></select></label>';
  /** The options of a recording tab from its address (#?video=1080&format=mp4… or #?take=…), when it is a preview copy: { height, format, read(name) }; else null. */
  function videoAddressOptions(kind) {
    const match = new RegExp('[?&]' + kind + '=(\\d+)').exec(location.hash);
    if (!match || !deck.hasAttribute('data-preview-copy')) return null;
    const read = name => (new RegExp('[?&]' + name + '=([^&]*)').exec(location.hash) || [])[1] || '';
    return { height: VIDEO_SIZES[match[1]] ? Number(match[1]) : 1080, format: /^(mp4|webm)$/.test(read('format')) ? read('format') : 'auto', read };
  }
  /** The card of a recording tab (Export as video, Record a take), shown on the page: a title, words, an optional part and buttons [[ui key, run, secondary, icon]]; the first button gets the keyboard. */
  function recordingCard(className, label, title, words, part, buttons) {
    const box = document.createElement('div');
    box.className = 'narrated-start video-card' + (className ? ' ' + className : '');
    markInterface(box);
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', label);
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
      button.addEventListener('click', () => runSafely('recording card', run));
      box.lastChild.appendChild(button);
      first = first || button;
    });
    deck.appendChild(box);
    if (first) first.focus();
    return box;
  }
  /** True when this browser can share a tab and record it (Chrome and Edge on a computer: Firefox and Safari cannot share This tab, CaptureController tells). */
  function videoCanRecord() { return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.MediaRecorder && 'CaptureController' in window && !isTouchScreen()); }

  /* ---- The editor's side: File › Share and export… as video… ---- */
  const videoExport = {
    choice: { height: 1080, format: 'auto', pace: 0 },   // what was chosen last, while the editor is open

    /** The window: size, file type and pace, the length and size it will have, and Record. */
    open() {
      editorCanvas.finishTyping();
      const dialog = editor.openDialog(ui('video.title'), { icon: 'video' });
      const grid = dialog.querySelector('.editor-template-grid');
      const code = editorLanguages.code(), narrated = narratedPlay.hasAny(editor.modelScenes(), code);   // (the narration of the language shown here, else the original's)
      grid.innerHTML = '<div class="reading-box"><p class="editor-note is-tip"></p>' +
        '<div class="picture-options">' + outputScope.fieldHtml() + VIDEO_FORMAT_FIELDS +   // (round 304: with talk versions, which slides)
        (narrated ? '' : '<label class="editor-field"><span class="vid-pace-label"></span><select class="vid-pace"></select></label>') + '</div>' +
        '<p class="editor-note vid-estimate" role="status"></p><p class="editor-note vid-limits"></p>' +
        '<div class="editor-buttons"><button type="button" class="is-primary vid-go"></button></div></div>';
      const box = grid.querySelector('.reading-box'), size = box.querySelector('.vid-size'), format = box.querySelector('.vid-format'), pace = box.querySelector('.vid-pace');
      const go = box.querySelector('.vid-go'), estimate = box.querySelector('.vid-estimate');
      box.querySelector('.editor-note').textContent = ui(narrated ? 'video.introNarrated' : 'video.intro') + (narratedPlay.hasSpoken(editor.modelScenes(), code) ? ' ' + ui('video.spokenNotRecorded') : '') +
        (narrated && editorLanguages.list().length ? ' ' + ui('video.narrationLanguage', { language: editorLanguages.nameOf(code), original: editorLanguages.originalName() }) : '');
      box.querySelector('.vid-limits').textContent = ui('video.limits');
      const can = videoFormatFields(box, this.choice);
      if (pace) {
        box.querySelector('.vid-pace-label').textContent = ui('video.pace');
        VIDEO_PACES.forEach(seconds => pace.appendChild(new Option(seconds ? ui('video.paceSeconds', { seconds }) : ui('video.pacePlanned'), String(seconds))));
        pace.value = String(this.choice.pace);
      }
      go.textContent = ui('video.record');
      const update = () => {
        this.choice = { height: Number(size.value), format: format.value, pace: pace ? Number(pace.value) : 0 };
        const picked = outputScope.fieldPicked(box), own = (picked.route && picked.route.times) || {};
        const talk = editor.presentedScenes(picked.scenes), breaks = talk.filter(isBreakSlide);
        const slides = talk.filter(scene => !isBreakSlide(scene)).map(scene => { const info = videoSlideInfo(scene, code); if (Number.isFinite(own[info.name])) info.estimate = own[info.name]; return info; });
        const total = videoTimeline(slides, videoPace(this.choice.pace, narrated)).total, breakSeconds = breaks.reduce((sum, scene) => sum + plannedSeconds(scene), 0);
        estimate.textContent = ui('video.estimate', { length: formatMinutesSeconds(total), mb: Math.max(1, Math.round(total / 60 * videoMegabytesPerMinute(this.choice.height))) }) +
          (breaks.length ? ' ' + ui(breaks.length === 1 ? 'video.breaksLeftOne' : 'video.breaksLeft', { count: breaks.length, length: formatMinutesSeconds(breakSeconds) }) : '');   // (the time plan counts the breaks: say why the video is shorter)
      };
      [size, format, pace, box.querySelector('.output-version')].forEach(field => { if (field) field.addEventListener('change', update); });
      update();
      if (!videoCanRecord() || !videoMimeChoice(can, 'auto', true)) {
        go.disabled = true;
        estimate.textContent = ui('video.unsupported');
      }
      go.addEventListener('click', () => this.start(outputScope.fieldPicked(box)));
      size.focus();
    },
    /** Record: the work as it is now (the slides `picked`, outputScope) in a new tab that records itself; its file is named after the version. */
    start(picked) {
      editor.closeDialog();
      const address = '#?video=' + this.choice.height + '&format=' + encodeURIComponent(this.choice.format) + '&pace=' + this.choice.pace;
      const opened = editor.openPreviewTab(address, outputScope.previewOptions(picked || outputScope.current()));
      showToast(ui(opened ? 'video.opened' : 'toast.popupBlockedTab'));
    },
  };

  /* ---- The recording tab: a preview copy opened at #?video=… ---- */
  const videoRecorder = {
    LEAD_MS: 1000,    // the first slide stands still this long before the talk starts
    TAIL_MS: 1500,    // and the last one this long after it ends
    SETTLE_MS: 700,   // after the share starts: the browser's "sharing this tab" bar may change the window's height
    options: null,    // { height, format, pace }
    phase: 'idle',    // idle, asking, recording, ending, done
    card: null,
    bar: null,
    stream: null,
    recorder: null,
    chunks: [],
    choice: null,     // the type recorded (videoMimeChoice)
    mode: '',         // region, element or tab: what the recording shows
    cancelled: false,
    reason: '',       // why the recording ended early ('' when it ran to the end)
    narrated: false,
    timer: 0,
    startedAt: 0,
    timeline: null,
    scene: null,
    slideStart: 0,
    plan: null,
    due: 0,
    blob: null,
    fileName: '',
    title: '',

    /** At start-up of a tab opened by Export as video: the Start card. */
    setUp(options) {
      this.options = options;
      this.title = document.title;
      this.narrated = narratedPlay.hasAny();
      deck.classList.add('is-video-export');
      window.addEventListener('keydown', event => this.onKey(event), true);
      ['pointerdown', 'click', 'wheel', 'touchstart'].forEach(type => window.addEventListener(type, event => this.onPointer(event), { capture: true, passive: false }));
      document.addEventListener('visibilitychange', () => this.progress());
      this.showCard('start');
    },
    /** The tab's card: what to do now (kind: start, denied, wrongSurface, unsupported, failed, cancelled, done). */
    showCard(kind, detail) {
      this.closeCard();
      const [width, height] = VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];
      const texts = {
        start: [editorTitle(), ui(this.narrated ? 'video.cardNoteNarrated' : 'video.cardNote', { height }) + (narratedPlay.hasSpoken() ? ' ' + ui('video.spokenNotRecorded') : '')],
        denied: [ui('video.deniedTitle'), ui('video.denied')],
        wrongSurface: [ui('video.deniedTitle'), ui('video.wrongSurface')],
        unsupported: [ui('video.unsupportedTitle'), ui('video.unsupported')],
        failed: [ui('video.failedTitle'), ui('video.failed', { error: detail || '' })],
        broken: [ui('video.brokenTitle'), ui('video.recordFailed')],
        cancelled: [ui('video.cancelledTitle'), ui('video.cancelled')],
        done: [ui('video.doneTitle'), detail || ''],
      }[kind];
      const shown = stage.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      const tipText = kind === 'start' && Math.round(shown.width * dpr) < width - 8 ? ui('video.smallWindow', { width: Math.round(shown.width * dpr), height: Math.round(shown.height * dpr), wanted: height }) :
        kind === 'done' && this.mode === 'tab' ? ui('video.wholeTab') : '';
      const tip = tipText ? Object.assign(document.createElement('p'), { className: 'video-card-tip', textContent: tipText }) : null;
      const buttons = [];
      if (kind === 'start' || kind === 'denied' || kind === 'wrongSurface' || kind === 'failed' || kind === 'broken') buttons.push([kind === 'start' ? 'video.startRecording' : 'video.tryAgain', () => this.begin(), false, 'video']);
      if (kind === 'cancelled' || kind === 'done') buttons.push(['video.recordAgain', () => { goToSlide(Math.max(0, nextPlayedIndex(-1))); this.showCard('start'); }, kind === 'done', 'video']);
      if (kind === 'done' && window.showSaveFilePicker) buttons.push(['video.saveCopy', () => this.saveCopy(), true]);
      buttons.push(['video.closeTab', () => window.close(), true]);
      this.card = recordingCard('', ui('video.title'), texts[0], texts[1], tip, buttons);
    },
    /** Removes the card of the recording tab. */
    closeCard() { if (this.card) { this.card.remove(); this.card = null; } },

    /** Start recording: the share prompt (straight from the click: the browser asks for one), the cut to the stage, then the talk plays. */
    begin() {
      if (this.phase !== 'idle' && this.phase !== 'done') return;
      if (!videoCanRecord()) { this.showCard('unsupported'); return; }
      const [width, height] = VIDEO_SIZES[this.options.height] || VIDEO_SIZES[1080];
      this.closeCard();
      this.phase = 'asking';
      this.cancelled = false;
      this.recorder = null;
      videoShareThisTab(width, height).then(stream => this.record(stream, width, height), error => {
        this.phase = 'idle';
        this.showCard(error && (error.name === 'NotAllowedError' || error.name === 'AbortError') ? 'denied' : error && error.name === 'NotSupportedError' ? 'unsupported' : 'failed', error && error.message);
      });
    },
    /** The share was given: cut it to the stage, choose the file type and start the recorder and the talk. */
    async record(stream, width, height) {
      this.stream = stream;
      if (this.cancelled) { this.release(); this.phase = 'done'; this.showCard('cancelled'); return; }   // (Esc while the share prompt was open)
      const track = stream.getVideoTracks()[0];
      if (!videoIsTab(track)) { this.release(); this.phase = 'idle'; this.showCard('wrongSurface'); return; }
      this.mode = await this.narrow(track);
      if (this.mode === 'other') { this.release(); this.phase = 'idle'; this.showCard('wrongSurface'); return; }
      try { await track.applyConstraints({ width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 30, max: 30 } }); } catch (e) { /* the browser keeps its own size */ }
      if (this.cancelled) { this.release(); this.phase = 'done'; this.showCard('cancelled'); return; }   // (Esc while the picture was set up)
      const can = type => MediaRecorder.isTypeSupported(type);
      this.choice = videoMimeChoice(can, this.options.format, stream.getAudioTracks().length > 0);
      if (!this.choice) { this.release(); this.phase = 'idle'; this.showCard('unsupported'); return; }
      try {
        this.recorder = new MediaRecorder(stream, { mimeType: this.choice.type, videoBitsPerSecond: videoBitrate(height), audioBitsPerSecond: VIDEO_AUDIO_BITS });
      } catch (error) { this.release(); this.phase = 'idle'; this.showCard('failed', error && error.message); return; }
      this.chunks = [];
      this.reason = '';
      this.recorder.addEventListener('dataavailable', event => { if (event.data && event.data.size) this.chunks.push(event.data); });
      this.recorder.addEventListener('stop', () => runSafely('video export', () => this.finish()));
      const recorder = this.recorder;
      recorder.addEventListener('error', () => { if (this.recorder === recorder && (this.phase === 'recording' || this.phase === 'ending')) { this.reason = 'video.recordFailed'; setTimeout(() => { if (this.recorder === recorder && this.phase === 'ending') this.finish(); }, this.phase === 'recording' ? 2500 : 1500); if (this.phase === 'recording') this.end(1000); } });   // (the browser's own stop follows with the last data; else end() finishes)
      track.addEventListener('ended', () => { if (this.phase === 'recording') { this.reason = 'video.shareEnded'; this.end(0); } });   // (Stop sharing in the browser's bar: what is recorded so far is kept)
      deck.classList.add('is-video-recording');
      const first = Math.max(0, nextPlayedIndex(-1));   // (the first slide filmed: not a break slide)
      goToSlide(first);
      await new Promise(resolve => setTimeout(resolve, this.SETTLE_MS));
      if (this.phase !== 'asking' || this.stream !== stream) return;   // (cancelled, or started again meanwhile)
      if (track.readyState === 'ended') { this.finish(); return; }   // (round 319: Stop sharing while the stage settled: nothing to record)
      try { this.recorder.start(1000); } catch (error) { deck.classList.remove('is-video-recording', 'is-video-element'); this.release(); this.recorder = null; this.phase = 'idle'; this.showCard('failed', error && error.message); return; }   // (the share goes off too)
      this.phase = 'recording';
      this.startedAt = performance.now();
      const order = [];
      for (let index = first, guard = 0; index >= 0 && guard <= scenes.length; index = nextPlayedIndex(index), guard++) order.push(videoSlideInfo(scenes[index]));
      this.timeline = videoTimeline(order, videoPace(this.options.pace, this.narrated));
      this.showBar();
      this.played = false;
      this.plan = null;   // (the last recording's is done: it must not end this one before it plays)
      this.timer = setInterval(() => runSafely('video export', () => this.tick()), 50);
      this.next = setTimeout(() => runSafely('video export', () => this.play()), this.LEAD_MS);
    },
    /** Cuts the shared tab to the stage: Region Capture (the pixels under the stage: the glows behind it too), else Element Capture, else nothing ('tab').
        'other': the browser can cut its own tab and could not cut this one, so another tab was chosen.
        elementFirst (Record a take): Element Capture first, so what lies over the stage outside it (the status bar, messages) stays out. */
    async narrow(track, elementFirst) {
      const region = async () => {
        try { if (window.CropTarget && track.cropTo) { await track.cropTo(await window.CropTarget.fromElement(stage)); return 'region'; } } catch (e) { /* not this tab, or no Region Capture */ }
        return '';
      };
      const element = async () => {
        try {
          if (window.RestrictionTarget && track.restrictTo) {
            deck.classList.add('is-video-element');   // (only the stage is drawn: it gets the page's background)
            await track.restrictTo(await window.RestrictionTarget.fromElement(stage));
            return 'element';
          }
        } catch (e) { deck.classList.remove('is-video-element'); }
        return '';
      };
      const cuts = !!((window.CropTarget && track.cropTo) || (window.RestrictionTarget && track.restrictTo));
      return (elementFirst ? (await element()) || (await region()) : (await region()) || (await element())) || (cuts ? 'other' : 'tab');
    },
    /** The talk starts: the narration plays it, or the slides' own plan. */
    play() {
      if (this.phase !== 'recording') return;
      this.played = true;   // (round 319: only now can a silent narration mean that it is over)
      if (this.narrated) { narratedPlay.start(); return; }
      this.enterSlide();
    },
    /** A new slide in the recording: its plan of clicks and how long it stays. */
    enterSlide() {
      this.scene = currentScene();
      this.slideStart = performance.now();
      this.plan = videoSlidePlan(videoSlideInfo(this.scene), videoPace(this.options.pace, false));
      this.due = Math.min(state.step, this.plan.steps.length);
    },
    /** Every 50 ms: the progress, and (without a narration) the clicks and slides that are due. */
    tick() {
      this.progress();
      if (this.phase !== 'recording') return;
      if (this.narrated) { if (this.played && performance.now() - this.startedAt > this.LEAD_MS + 500 && !narratedPlay.on) this.end(this.TAIL_MS); return; }
      if (!this.plan) return;
      if (currentScene() !== this.scene) this.enterSlide();
      const seconds = (performance.now() - this.slideStart) / 1000;
      while (this.due < this.plan.steps.length && seconds >= this.plan.steps[this.due]) { if (clicksLeft() > 1) goNext(true); this.due++; }
      if (seconds < this.plan.length) return;
      let guard = 0;
      while (clicksLeft() > 1 && guard++ < 60) goNext(true);
      const before = state.currentIndex, next = nextPlayedIndex(before);   // (break slides left out)
      if (next >= 0) goToSlide(next);
      if (state.currentIndex === before) this.end(this.TAIL_MS);
      else this.enterSlide();
    },
    /** The talk is over (or the share ended): the recorder stops after `tailMs`. */
    end(tailMs) {
      if (this.phase !== 'recording') return;
      this.phase = 'ending';
      if (narratedPlay.on) narratedPlay.stop();
      clearTimeout(this.next);
      this.next = setTimeout(() => { clearInterval(this.timer); try { if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop(); else this.finish(); } catch (error) { this.finish(); } }, tailMs);
    },
    /** Esc: the recording stops and nothing is saved. */
    cancel() {
      if (this.phase !== 'recording' && this.phase !== 'ending' && this.phase !== 'asking') return;
      this.cancelled = true;
      if (this.phase === 'asking' && !this.recorder) return;   // (the share prompt is open: its answer is dropped by record)
      this.phase = 'ending';
      clearTimeout(this.next);   // (its start or its end: a new recording is not stopped by the one before)
      clearInterval(this.timer);
      if (narratedPlay.on) narratedPlay.stop();
      try { if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop(); else this.finish(); } catch (error) { this.finish(); }
    },
    /** The recorder has stopped: the file downloads (or, cancelled, nothing). */
    finish() {
      if (this.phase === 'done' || this.phase === 'idle') return;   // (finished already: a late stop changes nothing)
      clearTimeout(this.next);
      clearInterval(this.timer);
      this.release();
      deck.classList.remove('is-video-recording', 'is-video-element');
      if (this.bar) { this.bar.remove(); this.bar = null; }
      document.title = this.title;
      const seconds = (performance.now() - this.startedAt) / 1000;
      this.phase = 'done';
      this.recorder = null;
      if (this.cancelled || !this.chunks.length) { this.chunks = []; this.showCard(!this.cancelled && this.reason === 'video.recordFailed' ? 'broken' : 'cancelled', this.reason && ui(this.reason)); return; }
      this.blob = new Blob(this.chunks, { type: this.choice.type.split(';')[0] });
      this.chunks = [];
      this.fileName = exportFileName('video', this.choice.extension, exportStem());
      downloadFile(this.fileName, this.blob, this.blob.type);
      const words = [ui('video.done', { name: this.fileName, mb: (this.blob.size / 1e6).toFixed(1), length: formatMinutesSeconds(seconds) })];
      if (!this.choice.asked) words.push(ui('video.otherFormat', { format: this.choice.extension.toUpperCase() }));
      if (this.reason) words.push(ui(this.reason));
      this.showCard('done', words.join(' '));
    },
    /** Stops the share (the browser's "sharing" bar goes away). */
    release() {
      if (this.stream) this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
      deck.classList.remove('is-video-element');   // (narrow() set it: every way out takes it off)
    },
    /** The done card's Save a copy…: the browser's save window (File System Access). */
    async saveCopy() {
      if (!this.blob || !window.showSaveFilePicker) return;
      try {
        const handle = await window.showSaveFilePicker({ suggestedName: this.fileName, types: [{ description: ui('video.fileType'), accept: { [this.blob.type]: ['.' + this.choice.extension] } }] });
        const writable = await handle.createWritable();
        await writable.write(this.blob);
        await writable.close();
        showToast(ui('video.savedCopy'));
      } catch (error) { if (!error || error.name !== 'AbortError') showToast(ui('video.failed', { error: error && error.message })); }
    },

    /** The calm progress line: shown where the recording cannot see it (Element Capture, or room under a cut-out stage); the tab's title always says it. */
    showBar() {
      const room = window.innerHeight - stage.getBoundingClientRect().bottom;
      if (this.mode !== 'element' && !(this.mode === 'region' && room >= 14)) return;
      const bar = this.bar = document.createElement('div');
      bar.className = 'video-progress';
      markInterface(bar);
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', ui('video.recordingLabel'));
      bar.innerHTML = '<i></i><span></span>';
      deck.appendChild(bar);
    },
    /** The share done and the time left, in the bar and the title. */
    progress() {
      if (this.phase !== 'recording' && this.phase !== 'ending') return;
      const total = (this.timeline ? this.timeline.total : 0) + (this.LEAD_MS + this.TAIL_MS) / 1000;
      const passed = (performance.now() - this.startedAt) / 1000, share = this.phase === 'ending' ? 1 : Math.min(.99, total ? passed / total : 0);
      const left = formatMinutesSeconds(Math.max(0, total - passed)), percent = Math.round(share * 100);
      document.title = ui(document.hidden ? 'video.titleHidden' : 'video.titleRecording', { percent, left });
      if (!this.bar) return;
      this.bar.style.setProperty('--done', percent + '%');
      this.bar.querySelector('span').textContent = ui('video.barText', { percent, left });
      this.bar.setAttribute('aria-valuenow', String(percent));
    },

    /** Keys while recording: Esc cancels, every other key is held back (a stray key must not move the talk). */
    onKey(event) {
      if (this.phase === 'recording' || this.phase === 'ending' || this.phase === 'asking') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.key === 'Escape') this.cancel();
        return;
      }
    },
    /** A click on the slide while recording would move the talk: held back. */
    onPointer(event) {
      if (this.phase !== 'recording' && this.phase !== 'ending') return;
      if (event.cancelable) event.preventDefault();
      event.stopImmediatePropagation();
    },

    /** A preview copy opened by Export as video (#?video=1080&format=mp4&pace=0) records itself, once the page has started. */
    fromAddress() {
      const found = videoAddressOptions('video');
      if (!found) return;
      const options = { height: found.height, format: found.format, pace: VIDEO_PACES.includes(Number(found.read('pace'))) ? Number(found.read('pace')) : 0 };
      setTimeout(() => runSafely('video export', () => this.setUp(options)), 0);   // (after init: section 23)
    },
  };
  videoRecorder.fromAddress();   // (read now: the first slide changes the address)
